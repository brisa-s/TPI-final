// ==========================================================
// DEPENDENCIAS Y CONFIGURACIÓN
// ==========================================================
require('dotenv').config(); 
const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');
const bcrypt = require('bcrypt');
const cors = require('cors');
const jwt = require('jsonwebtoken');

const app = express();
const port = process.env.PORT || 3000;

// VARIABLES DE ENTORNO
const JWT_SECRET = process.env.JWT_SECRET || 'boletin';
const saltRounds = parseInt(process.env.SALT_ROUNDS) || 10;
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'boletinbdbn'
};

// FUNCIÓN DE CONEXIÓN Y CONSULTAS
const executeQuery = async (query, params = []) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.execute(query, params);
        return rows;
    } catch (error) {
        console.error('ERROR CRÍTICO DE BASE DE DATOS:', error.code, error.message);
        // LANZA EL ERROR PARA QUE SEA CAPTURADO POR LA RUTA
        throw new Error('Database query failed: ' + error.message);
    } finally {
        if (connection) connection.end();
    }
};

// MIDDLEWARES
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// ==========================================================
// MIDDLEWARES DE AUTORIZACIÓN Y AUTENTICACIÓN
// ==========================================================

// 1. MIDDLEWARE PARA VERIFICAR TOKEN
const verifyToken = (req, res, next) => {
    // Busca el token en el encabezado 'Authorization'
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        return res.status(401).json({ message: 'Acceso denegado. No se proporcionó token.' });
    }

    const token = authHeader.split(' ')[1]; // El formato es "Bearer <token>"

    if (!token) {
        return res.status(401).json({ message: 'Acceso denegado. Formato de token inválido.' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            console.error("Error de verificación JWT:", err.message);
            return res.status(403).json({ message: 'Token inválido o expirado.' });
        }
        // Agrega la información decodificada (incluyendo el rol) al objeto de solicitud
        req.user = decoded; 
        next();
    });
};

// 2. MIDDLEWARE PARA ROLES ESPECÍFICOS
const isAdmin = (req, res, next) => {
    // Convierte a minúsculas para evitar problemas de case sensitivity
    if (req.user && req.user.rol.toLowerCase() === 'administrador') {
        next();
    } else {
        res.status(403).json({ message: 'Acceso denegado. Se requiere rol de Administrador.' });
    }
};

const isProfessorOrAdmin = (req, res, next) => {
    const role = req.user.rol.toLowerCase();
    if (req.user && (role === 'profesor' || role === 'administrador')) {
        next();
    } else {
        res.status(403).json({ message: 'Acceso denegado. Se requiere rol de Profesor o Administrador.' });
    }
};

// ==========================================================
// RUTA DE REGISTRO
// ==========================================================
app.post('/api/registro', async (req, res) => {
    const { DNI, Nombre_Apellido, Password, ID_curso } = req.body; 
    
    // Asignamos el rol 'alumno' por defecto según el requisito
    const rol = 'alumno'; 
    
    if (!DNI || !Nombre_Apellido || !Password || !ID_curso) {
        return res.status(400).json({ message: 'Faltan datos obligatorios.' });
    }

    try {
        // 1. Verificar si el DNI ya existe
        const existingUser = await executeQuery('SELECT DNI FROM usuarios WHERE DNI = ?', [DNI]);
        if (existingUser.length > 0) {
            return res.status(409).json({ message: 'El DNI ingresado ya se encuentra registrado.' });
        }

        // 2. Hashear la contraseña
        const hashedPassword = await bcrypt.hash(Password, saltRounds);

        // 3. Insertar el nuevo usuario
        const result = await executeQuery('INSERT INTO usuarios (DNI, Nombre_Apellido, Password, rol, ID_curso) VALUES (?, ?, ?, ?, ?)', [DNI, Nombre_Apellido, hashedPassword, rol, ID_curso]);
        
        if (result.affectedRows > 0) {
            res.status(201).json({ message: 'Registro exitoso. Eres Alumno por defecto.' });
        } else {
            res.status(500).json({ message: 'Error al insertar el usuario.' });
        }

    } catch (error) {
        console.error('Error en el registro:', error);
        res.status(500).json({ message: 'Error interno del servidor durante el registro.' });
    }
});

// ==========================================================
// RUTA DE LOGIN
// ==========================================================
app.post('/api/login', async (req, res) => {
    const { DNI, password } = req.body;

    if (!DNI || !password) {
        return res.status(400).json({ message: 'Faltan DNI o Contraseña.' });
    }

    try {
        // 1. Buscar el usuario
        // Trae la contraseña (Password) y el ID_curso para el token
        const user = await executeQuery('SELECT ID_usuario, DNI, Nombre_Apellido, Password, rol, ID_curso FROM usuarios WHERE DNI = ?', [DNI]);

        if (user.length === 0) {
            return res.status(401).json({ message: 'DNI o Contraseña incorrectos.' });
        }

        // 2. Comparar la contraseña ingresada con el hash guardado (¡Usando Password!)
        // El error anterior ('data and hash arguments required') estaba aquí.
        const match = await bcrypt.compare(password, user[0].Password); 

        if (!match) {
            return res.status(401).json({ message: 'DNI o Contraseña incorrectos.' });
        }

        // 3. Crear el Token JWT
        // ELIMINAR LA CONTRASEÑA del objeto antes de generar el token y responder
        delete user[0].Password; // <--- CAMBIO CRUCIAL DE SEGURIDAD
        
        const token = jwt.sign(user[0], JWT_SECRET, { expiresIn: '8h' });

        // 4. Respuesta exitosa
        res.json({ message: 'Login exitoso', token, user: user[0] });

    } catch (error) {
        console.error('Error en el login:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});

// ==========================================================
// RUTAS DE ADMINISTRADOR
// ==========================================================

// Obtener todos los usuarios (para Admin.html)
app.get('/api/users/all', verifyToken, isAdmin, async (req, res) => {
    try {
        // Consulta avanzada para traer Nombre_Curso junto al usuario
        const users = await executeQuery(`
            SELECT 
                u.ID_usuario, 
                u.DNI, 
                u.Nombre_Apellido, 
                u.rol, 
                u.ID_curso,
                c.Nombre_Curso
            FROM usuarios u
            LEFT JOIN cursos c ON u.ID_curso = c.ID_curso
        `);
        res.json(users);
    } catch (error) {
        console.error('Error al obtener usuarios:', error);
        res.status(500).json({ message: 'Error interno del servidor al obtener usuarios.' });
    }
});

// Editar un usuario (incluye rol y contraseña)


app.put('/api/users/:id', verifyToken, async (req, res) => {
    const userId = req.params.id;
    const { nombre_apellido, rol, id_curso, password } = req.body; // El frontend envía 'password', no 'new_password'

    try {
        let updateFields = [];
        let updateValues = [];

        // Agrega campos no opcionales
        if (nombre_apellido) {
            updateFields.push('Nombre_Apellido = ?');
            updateValues.push(nombre_apellido);
        }
        if (rol) {
            updateFields.push('Rol = ?');
            updateValues.push(rol);
        }

        // Manejo del ID_curso
        updateFields.push('ID_curso = ?');
        // Usa id_curso si existe, de lo contrario, usa NULL (para profesores/admins)
        updateValues.push(id_curso || null); 
        
        // Manejo de la contraseña (solo si se proporciona)
        if (password) {
            const hashedPassword = await bcrypt.hash(password, saltRounds);
            updateFields.push('Password = ?');
            updateValues.push(hashedPassword);
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ message: 'No se proporcionaron datos válidos para actualizar.' });
        }

        const query = `
            UPDATE usuarios 
            SET ${updateFields.join(', ')} 
            WHERE ID_usuario = ?
        `;
        
        // El último valor siempre es el ID del usuario para el WHERE
        updateValues.push(userId); 

        const result = await executeQuery(query, updateValues);

        if (result.affectedRows === 0) {
             return res.status(404).json({ message: 'Usuario no encontrado o no se realizaron cambios.' });
        }

        res.json({ message: 'Usuario actualizado exitosamente.' });

    } catch (error) {
        console.error('Error al actualizar usuario:', error); // Muestra el error de SQL aquí
        res.status(500).json({ message: 'Error interno del servidor al actualizar usuario.' });
    }
});

// Eliminar un usuario (¡CORREGIDA!)
app.delete('/api/users/:id', verifyToken, isAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        // 1. ELIMINACIÓN DE DEPENDENCIAS EN CASCADA MANUAL
        // Esto soluciona el error si la tabla 'notas' no tiene ON DELETE CASCADE.
        // Eliminar todas las notas asociadas al usuario.
        await executeQuery('DELETE FROM notas WHERE ID_usuario = ?', [id]); 

        // 2. ELIMINAR ASIGNACIONES DE PROFESOR
        // Aunque la FK debería tener ON DELETE CASCADE, esta eliminación es redundante
        // si la base de datos está bien configurada, pero garantiza la limpieza.
        // Si el usuario es profesor, se eliminan sus asignaciones (profesor_materia_curso).
        await executeQuery('DELETE FROM profesor_materia_curso WHERE ID_profesor = ?', [id]);
        
        // 3. ELIMINAR AL USUARIO
        const result = await executeQuery('DELETE FROM usuarios WHERE ID_usuario = ?', [id]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Usuario no encontrado.' });
        }
        res.json({ message: 'Usuario eliminado correctamente.' });
        
    } catch (error) {
        console.error('Error al eliminar usuario:', error);
        // Devolvemos un mensaje más útil en caso de que persista el error
        res.status(500).json({ message: 'Error interno del servidor al eliminar usuario.', detail: error.message });
    }
});

// Obtener lista de profesores (para el selector de asignaciones)
app.get('/api/profesores', verifyToken, isAdmin, async (req, res) => {
    try {
        const profesores = await executeQuery("SELECT ID_usuario, Nombre_Apellido FROM usuarios WHERE rol = 'profesor' ORDER BY Nombre_Apellido");
        res.json(profesores);
    } catch (error) {
        console.error('Error al obtener profesores:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});

// Obtener lista de materias
app.get('/api/materias', verifyToken, async (req, res) => {
    try {
        const materias = await executeQuery('SELECT * FROM materias ORDER BY Nombre_Materia');
        res.json(materias);
    } catch (error) {
        console.error('Error al obtener materias:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});

// Obtener lista de cursos
app.get('/api/cursos', async (req, res) => {
    try {
        const cursos = await executeQuery('SELECT * FROM cursos ORDER BY Nombre_Curso');
        res.json(cursos);
    } catch (error) {
        console.error('Error al obtener cursos:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});


// ==========================================================
// RUTAS DE ASIGNACIONES (profesor_materia_curso)
// ==========================================================

// POST para crear una nueva asignación (¡CORREGIDA!)
app.post('/api/asignaciones', verifyToken, isAdmin, async (req, res) => {
    // Asegúrate de que los nombres de las propiedades coincidan con los de main.js
    const { ID_profesor, ID_materia, ID_curso } = req.body; 

    if (!ID_profesor || !ID_materia || !ID_curso) {
        return res.status(400).json({ message: 'Faltan campos obligatorios: profesor, materia o curso.' });
    }

    try {
        // Query de inserción directa. No debe haber ningún 'WHERE' ni condicional aquí.
        const insertQuery = `
            INSERT INTO profesor_materia_curso (ID_profesor, ID_materia, ID_curso)
            VALUES (?, ?, ?)
        `;
        const result = await executeQuery(insertQuery, [ID_profesor, ID_materia, ID_curso]);

        res.status(201).json({ 
            message: 'Asignación creada exitosamente.', 
            id: result.insertId 
        });

    } catch (error) {
        console.error('Error al crear asignación:', error);
        
        // Manejo de errores específicos (útil para el administrador)
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Esta asignación ya existe para el profesor en ese curso.' });
        }
        if (error.code === 'ER_NO_REFERENCED_ROW_2') {
             return res.status(400).json({ message: 'Error de datos: El profesor, materia o curso seleccionado no existe en la base de datos.', detail: error.message });
        }

        res.status(500).json({ message: 'Error interno del servidor al crear la asignación.', detail: error.message });
    }
});

// Obtener todas las asignaciones (para la tabla Admin.html)
app.get('/api/asignaciones/all', verifyToken, isAdmin, async (req, res) => {
    try {
        const assignments = await executeQuery(`
            SELECT 
                pmc.ID_asignacion, 
                u.Nombre_Apellido AS Profesor, 
                m.Nombre_Materia AS Materia, 
                c.Nombre_Curso AS Curso
            FROM profesor_materia_curso pmc
            JOIN usuarios u ON pmc.ID_profesor = u.ID_usuario
            JOIN materias m ON pmc.ID_materia = m.ID_Materia
            JOIN cursos c ON pmc.ID_curso = c.ID_curso
            ORDER BY u.Nombre_Apellido, c.Nombre_Curso, m.Nombre_Materia
        `);
        res.json(assignments);
    } catch (error) {
        console.error('Error al obtener asignaciones:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});

// Eliminar una asignación
app.delete('/api/asignaciones/:id', verifyToken, isAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        const result = await executeQuery('DELETE FROM profesor_materia_curso WHERE ID_asignacion = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Asignación no encontrada.' });
        }
        res.json({ message: 'Asignación eliminada correctamente.' });
    } catch (error) {
        console.error('Error al eliminar asignación:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});


// ==========================================================
// RUTAS DE PROFESOR
// ==========================================================

// Obtener las asignaciones de un profesor (para vista profe.html)
app.get('/api/profesor/asignaciones/:dni', verifyToken, isProfessorOrAdmin, async (req, res) => {
    const { dni } = req.params;
    try {
        const user = await executeQuery('SELECT ID_usuario FROM usuarios WHERE DNI = ?', [dni]);
        if (user.length === 0) {
            return res.status(404).json({ message: 'Usuario (Profesor) no encontrado.' });
        }
        const ID_profesor = user[0].ID_usuario;

        const assignments = await executeQuery(`
            SELECT 
                pmc.ID_asignacion, 
                pmc.ID_materia, 
                m.Nombre_Materia, 
                c.Nombre_Curso,
                pmc.ID_curso 
            FROM profesor_materia_curso pmc
            JOIN materias m ON pmc.ID_materia = m.ID_Materia
            JOIN cursos c ON pmc.ID_curso = c.ID_curso
            WHERE pmc.ID_profesor = ?
            ORDER BY c.Nombre_Curso, m.Nombre_Materia
        `, [ID_profesor]);

        res.json(assignments);

    } catch (error) {
        console.error('Error al obtener asignaciones del profesor:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});

// Obtener la lista de alumnos de un curso y sus notas para una materia
app.get('/api/alumnos-notas/:idAsignacion', verifyToken, isProfessorOrAdmin, async (req, res) => {
    const { idAsignacion } = req.params;

    try {
        // 1. Obtener los detalles de la asignación (ID_curso y ID_materia)
        const assignmentInfo = await executeQuery('SELECT ID_curso, ID_materia FROM profesor_materia_curso WHERE ID_asignacion = ?', [idAsignacion]);
        
        if (assignmentInfo.length === 0) {
            return res.status(404).json({ message: 'Asignación no encontrada.' });
        }

        const { ID_curso, ID_materia } = assignmentInfo[0];

        // 2. Obtener los alumnos de ese curso y su nota para esa materia
        const studentsQuery = `
            SELECT 
                u.ID_usuario, 
                u.DNI, 
                u.Nombre_Apellido,
                n.p1_1, n.p1_2, n.final1, n.recuperatorio1,
                n.p2_1, n.p2_2, n.final2, n.recuperatorio2,
                n.Nota_Final_Anual, n.rec_diciembre, n.rec_febrero
            FROM usuarios u
            LEFT JOIN notas n 
                ON u.ID_usuario = n.ID_usuario AND n.ID_Materia = ?
            WHERE u.ID_curso = ? AND u.rol = 'alumno'
            ORDER BY u.Nombre_Apellido
        `;
        
        const students = await executeQuery(studentsQuery, [ID_materia, ID_curso]);

        res.json(students);

    } catch (error) {
        console.error('Error al obtener alumnos y notas:', error);
        res.status(500).json({ message: 'Error interno del servidor.' });
    }
});

// Guardar/Actualizar notas (lógica ON DUPLICATE KEY UPDATE)
app.post('/api/notas/save', verifyToken, isProfessorOrAdmin, async (req, res) => {
    // El frontend debe enviar un array de objetos con: ID_usuario, ID_Materia, y las 11 notas.
    const grades = req.body; 

    if (!Array.isArray(grades) || grades.length === 0) {
        return res.status(400).json({ message: 'No se recibieron datos de notas válidos.' });
    }
    
    // Consulta SQL base con ON DUPLICATE KEY UPDATE (requiere clave única en notas: ID_usuario, ID_Materia)
    const query = `
        INSERT INTO notas 
        (ID_usuario, ID_Materia, p1_1, p1_2, final1, recuperatorio1, p2_1, p2_2, final2, recuperatorio2, Nota_Final_Anual, rec_diciembre, rec_febrero) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            p1_1 = VALUES(p1_1),
            p1_2 = VALUES(p1_2),
            final1 = VALUES(final1),
            recuperatorio1 = VALUES(recuperatorio1),
            p2_1 = VALUES(p2_1),
            p2_2 = VALUES(p2_2),
            final2 = VALUES(final2),
            recuperatorio2 = VALUES(recuperatorio2),
            Nota_Final_Anual = VALUES(Nota_Final_Anual),
            rec_diciembre = VALUES(rec_diciembre),
            rec_febrero = VALUES(rec_febrero);
    `;

    try {
        let results = [];
        for (const grade of grades) {
            const params = [
                grade.ID_usuario, grade.ID_Materia, 
                grade.p1_1, grade.p1_2, grade.final1, grade.recuperatorio1,
                grade.p2_1, grade.p2_2, grade.final2, grade.recuperatorio2,
                grade.Nota_Final_Anual, grade.rec_diciembre, grade.rec_febrero
            ];
            // Se usa .execute para el manejo de múltiples inserciones/actualizaciones
            const result = await executeQuery(query, params); 
            results.push(result);
        }

        res.json({ message: 'Notas guardadas/actualizadas exitosamente.', details: results.length + ' registros procesados.' });
    } catch (error) {
        console.error('Error al guardar notas:', error);
        res.status(500).json({ message: 'Error interno del servidor al guardar las notas.' });
    }
});


// ==========================================================
// RUTA DE BOLETÍN (Alumno)
// ==========================================================

// Obtener toda la información del boletín de un alumno
app.get('/api/boletin/:dni', verifyToken, async (req, res) => {
    const { dni } = req.params;
    // Permite que un alumno vea su propio boletín, o un admin/profe vea el de otros (si el token lo permite, aunque la lógica del frontend limita esto)
    const userRole = req.user.rol.toLowerCase();
    
    // Si no es admin y el DNI del token no coincide con el DNI solicitado, denegar.
    if (userRole !== 'administrador' && String(req.user.DNI).trim() !== String(dni).trim()) {
         return res.status(403).json({ message: 'Acceso denegado. Solo puede ver su propio boletín.' });
    }

    try {
        // 1. Obtener información del usuario
        const userQuery = `
            SELECT 
                u.ID_usuario, u.DNI, u.Nombre_Apellido, u.ID_curso,
                c.Nombre_Curso
            FROM usuarios u
            JOIN cursos c ON u.ID_curso = c.ID_curso
            WHERE u.DNI = ? AND u.rol = 'alumno'
        `;
        const userResult = await executeQuery(userQuery, [dni]);

        if (userResult.length === 0) {
            return res.status(404).json({ message: 'Alumno no encontrado.' });
        }
        const userInfo = userResult[0];

        // 2. Obtener todas las notas del usuario (JOIN con materias para el nombre)
        const gradesQuery = `
            SELECT 
                m.Nombre_Materia,
                n.p1_1, n.p1_2, n.final1, n.recuperatorio1,
                n.p2_1, n.p2_2, n.final2, n.recuperatorio2,
                n.Nota_Final_Anual, n.rec_diciembre, n.rec_febrero
            FROM notas n
            JOIN materias m ON n.ID_Materia = m.ID_Materia
            WHERE n.ID_usuario = ?
            ORDER BY m.Nombre_Materia
        `;
        const gradesResult = await executeQuery(gradesQuery, [userInfo.ID_usuario]);

        // Mapear los resultados para un formato más usable en el frontend
        const grades = gradesResult.map(row => ({
            Nombre_Materia: row.Nombre_Materia, 
            // 1er Trimestre
            Nota1_P1: row.p1_1, 
            Nota2_P1: row.p1_2,
            Final1: row.final1,
            Recuperatorio1: row.recuperatorio1,
            // 2do Trimestre
            Nota1_P2: row.p2_1,
            Nota2_P2: row.p2_2,
            Final2: row.final2,
            Recuperatorio2: row.recuperatorio2,
            // Instancias Anuales
            Final_Anual: row.Nota_Final_Anual, 
            RecDiciembre: row.rec_diciembre, 
            RecFebrero: row.rec_febrero
        }));

        res.json({ userInfo, grades });

    } catch (error) {
        console.error('Error al obtener boletín:', error);
        res.status(500).json({ message: 'Error interno del servidor al cargar el boletín.' });
    }
});


// ==========================================================
// RUTA POR DEFECTO Y ARRANQUE
// ==========================================================

// Servir archivos estáticos para la ruta raíz (si no se encuentra una ruta API)
app.get('/', (req, res) => {
    // Redirige al login por defecto
    res.sendFile(path.join(__dirname, 'login para acceder.html'));
});

// Manejo de rutas no encontradas (404 para API)
app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/api')) {
        res.status(404).json({ message: 'Ruta de API no encontrada' });
    } else {
        // Para cualquier otra ruta que no sea API, intenta servir un archivo HTML
        next();
    }
});

app.listen(port, () => {
    console.log(`Servidor Node.js corriendo en http://localhost:${port}`);
});