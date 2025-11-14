const BASE_API_URL = 'http://localhost:3000/api';
const API_URL_ASIGNACIONES = (dni) => `${BASE_API_URL}/profesor/asignaciones/${dni}`;
const API_URL_ALUMNOS_NOTAS = (idAsignacion) => `${BASE_API_URL}/alumnos-notas/${idAsignacion}`;
const API_URL_SAVE_NOTAS = `${BASE_API_URL}/notas/save`;

// Variables globales actualizadas
let currentUser = null;
let jwtToken = null; 
// currentAssignment almacena las IDs de la asignación seleccionada
let currentAssignment = null; 
// Almacena la lista actual de estudiantes para facilitar el guardado
let currentStudents = []; 

// 🚀 NUEVA CONSTANTE: Lista completa de todas las claves de notas
const GRADE_KEYS = [
    'p1_1', 'p1_2', 'final1', 'recuperatorio1', 
    'p2_1', 'p2_2', 'final2', 'recuperatorio2',
    'Nota_Final_Anual', 'rec_diciembre', 'rec_febrero'
];


// Elementos del DOM
const assignmentSelect = document.getElementById('assignment-select');
const gradesBody = document.getElementById('student-grades-body');
const gradesManager = document.getElementById('grades-management');
const saveGradesBtn = document.getElementById('save-grades-btn');
const currentCourseSpan = document.getElementById('current-course');
const currentSubjectSpan = document.getElementById('current-subject');

// FUNCIÓN HELPER: Crea los encabezados con el token JWT
const getAuthHeaders = (extraHeaders = {}) => {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${jwtToken}`, // Envía el token
        ...extraHeaders
    };
};

// Función defensiva para obtener la nota. Maneja null y undefined.
const getGradeValue = (student, key) => {
    // Si es null o undefined, devuelve una cadena vacía.
    const value = student[key];
    return (value !== null && value !== undefined) ? value : '';
};


// ==========================================================
// 1. FUNCIONES DE CARGA DE DATOS
// ==========================================================

// Carga las asignaciones del profesor actual
const loadAssignments = async () => {
    assignmentSelect.innerHTML = '<option value="">Cargando asignaciones...</option>';
    try {
        // Envío del token en el header
        const response = await fetch(API_URL_ASIGNACIONES(currentUser.DNI), {
            headers: getAuthHeaders()
        });
        
        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new Error('Error de sesión: Token expirado o inválido.');
            }
            throw new Error(`Error al obtener asignaciones. Código: ${response.status}`);
        }
        
        const assignments = await response.json();
        
        assignmentSelect.innerHTML = '<option value="">Seleccione una asignación</option>';
        if (assignments.length > 0) {
            assignments.forEach(assign => {
                const option = document.createElement('option');
                option.value = assign.ID_asignacion;
                option.textContent = `${assign.Nombre_Materia} - ${assign.Nombre_Curso}`;
                // Guardamos datos para no hacer más peticiones
                option.dataset.course = assign.Nombre_Curso;
                option.dataset.subject = assign.Nombre_Materia;
                option.dataset.idMateria = assign.ID_materia; // <<-- Usamos ID_materia
                // Se agrega ID_curso al dataset
                option.dataset.idCurso = assign.ID_curso; 
                assignmentSelect.appendChild(option);
            });
        } else {
            assignmentSelect.innerHTML = '<option value="">No tiene asignaciones.</option>';
        }
    } catch (error) {
        console.error('Error al cargar asignaciones:', error);
        assignmentSelect.innerHTML = `<option value="">Error al cargar: ${error.message}</option>`;
        
        // Si hay error de token, forzar logout
        if (error.message.includes('Token')) {
            alert('Sesión expirada o inválida. Por favor, inicie sesión de nuevo.');
            localStorage.removeItem('token');
            localStorage.removeItem('currentUser');
            window.location.href = 'login para acceder.html';
        }
    }
};

// Carga los alumnos y sus notas para una asignación
const loadStudentsAndGrades = async (idAsignacion, subjectName, courseName, idMateria, idCurso) => {
    // 1. Actualizar el estado global de la asignación
    // Se agrega idCurso al estado global
    currentAssignment = { idAsignacion, idMateria, courseName, subjectName, idCurso, ID_profesor: currentUser.ID_usuario }; 
    currentStudents = []; // Limpiar la lista de estudiantes
    // COLSPAN ACTUALIZADO a 13: 2 columnas de info (DNI, Alumno) + 11 columnas de notas
    gradesBody.innerHTML = '<tr><td colspan="13">Cargando alumnos y notas...</td></tr>'; 
    gradesManager.style.display = 'block';
    
    // 2. Actualizar el DOM con la información actual
    currentCourseSpan.textContent = courseName;
    currentSubjectSpan.textContent = subjectName;

    try {
        const response = await fetch(API_URL_ALUMNOS_NOTAS(idAsignacion), {
            headers: getAuthHeaders()
        });

        if (!response.ok) {
            throw new Error(`Error al obtener alumnos y notas. Código: ${response.status}`);
        }
        
        const students = await response.json();
        currentStudents = students; // Guardar la lista de estudiantes
        
        renderGradesTable(students);

    } catch (error) {
        console.error('Error al cargar alumnos y notas:', error);
        // COLSPAN ACTUALIZADO a 13
        gradesBody.innerHTML = `<tr><td colspan="13">Error: ${error.message}</td></tr>`; 
        
        // Si hay error de token, forzar logout
        if (error.message.includes('Token')) {
            alert('Sesión expirada o inválida. Por favor, inicie sesión de nuevo.');
            localStorage.removeItem('token');
            localStorage.removeItem('currentUser');
            window.location.href = 'login para acceder.html';
        }
    }
};

// ==========================================================
// 2. FUNCIONES DE RENDERING Y MANIPULACIÓN DE DATOS
// ==========================================================

// Renderiza la tabla de notas
const renderGradesTable = (students) => {
    gradesBody.innerHTML = '';

    if (students.length === 0) {
        // COLSPAN ACTUALIZADO a 13
        gradesBody.innerHTML = '<tr><td colspan="13">No hay alumnos asignados a este curso.</td></tr>'; 
        return;
    }

    students.forEach(student => {
        const row = gradesBody.insertRow();
        // **IMPORTANTE**: Asignar ID_usuario a la fila para referencia futura si es necesario
        row.dataset.idUsuario = student.ID_usuario;

        // Celdas de información del alumno
        row.insertCell().textContent = student.DNI;
        row.insertCell().textContent = student.Nombre_Apellido;
        
        // Función para crear la celda de input de nota
        const createGradeInput = (gradeKey) => {
            const cell = row.insertCell();
            const input = document.createElement('input');
            input.type = 'number';
            input.min = 1;
            input.max = 10;
            input.step = 0.01;
            input.value = getGradeValue(student, gradeKey); // Pone la nota actual si existe
            input.dataset.gradeKey = gradeKey;

            // ASIGNAR ID_usuario y DNI al input (necesario para saveGrades)
            input.dataset.idUsuario = student.ID_usuario;
            input.dataset.dni = student.DNI;
            
            input.classList.add('grade-input'); // Añadir clase para facilitar selección en saveGrades
            cell.appendChild(input);
        };

        // BUCLE: Crea celdas de input para todas las 11 notas
        GRADE_KEYS.forEach(key => {
            createGradeInput(key);
        });
    });
};

// ==========================================================
// 3. FUNCIONES DE GUARDADO
// ==========================================================

// Función para guardar todas las notas modificadas
const saveGrades = async () => {
    if (!currentAssignment) {
        alert('Por favor, seleccione primero una asignación (Materia y Curso).');
        return;
    } 

    const studentsToSave = new Map();
    const inputs = gradesBody.querySelectorAll('.grade-input'); 

    // Recolectar datos de todos los inputs en la tabla, organizados por estudiante
    for (const input of inputs) {
        // Si el campo está vacío, enviamos null para la DB
        const gradeValue = input.value.trim() === '' ? null : parseFloat(input.value);
        const gradeKey = input.dataset.gradeKey;
        
        // Validación estricta de ID_usuario
        const idUsuario = parseInt(input.dataset.idUsuario); 
        if (isNaN(idUsuario) || idUsuario <= 0) {
             console.error('Error: ID_usuario inválido encontrado en el input:', input);
             alert('Error interno: Uno de los campos de nota tiene un ID de usuario inválido. Recargue la página.');
             return; // Detiene el guardado
        }
        
        // **Validación de rango**
        if (gradeValue !== null && (gradeValue < 1 || gradeValue > 10)) {
            const student = currentStudents.find(s => s.ID_usuario === idUsuario);
            alert(`Error: La nota para ${student ? student.Nombre_Apellido : 'un alumno'} en ${gradeKey} debe estar entre 1 y 10.`);
            // Detener el guardado y no enviar la solicitud
            return; 
        }
        
        if (!studentsToSave.has(idUsuario)) {
             const studentData = currentStudents.find(s => s.ID_usuario === idUsuario) || {};
             
             // Creamos el objeto con claves que el servidor pueda entender
             const noteObject = {
                 ID_usuario: idUsuario, // Usar ID_usuario o ID_usuario_alumno, revisar server.js
                 DNI: input.dataset.dni,
                 ID_asignacion: parseInt(currentAssignment.idAsignacion), // Añadimos ID_asignacion
                 ID_Materia: parseInt(currentAssignment.idMateria), // Añadimos ID_materia
             };
             
             // Inicializamos las 11 notas con el valor existente (o null si está vacío)
             GRADE_KEYS.forEach(key => {
                 const existingValue = getGradeValue(studentData, key);
                 // Convertimos a float o usamos null
                 noteObject[key] = (existingValue === '' || existingValue === null) ? null : parseFloat(existingValue); 
             });
             
             studentsToSave.set(idUsuario, noteObject);
        }
        
        // Sobreescribimos la nota en el objeto del mapa con el valor del input
        studentsToSave.get(idUsuario)[gradeKey] = gradeValue;
    }
    
    // El array final que contiene todos los objetos de nota completos
    const gradesPayload = Array.from(studentsToSave.values());

    if (gradesPayload.length === 0) {
        alert('No se encontraron notas para guardar.');
        return;
    }

    if (!confirm(`¿Está seguro de guardar las notas para la materia ${currentAssignment.subjectName}? Se enviarán las 11 notas por cada alumno.`)) {
        return;
    }
    
    // Deshabilitar botón
    saveGradesBtn.disabled = true;
    saveGradesBtn.textContent = 'Guardando...';

    try {
        const response = await fetch(API_URL_SAVE_NOTAS, {
            method: 'POST',
            headers: getAuthHeaders(),
            // 🚀 CORRECCIÓN CLAVE: Enviamos el array de objetos directamente, 
            // ya que contiene todos los datos de la asignación por alumno (ID_asignacion, ID_materia)
            body: JSON.stringify(gradesPayload) 
        });

        if (!response.ok) {
            // Lee el mensaje de error del servidor si está disponible
            const errorData = await response.json();
            throw new Error(`Error al guardar notas. Código: ${response.status}. Mensaje: ${errorData.message || 'Error desconocido.'}`);
        }
        
        // Recargar los datos para ver las notas actualizadas
        await loadStudentsAndGrades(currentAssignment.idAsignacion, currentAssignment.subjectName, currentAssignment.courseName, currentAssignment.idMateria, currentAssignment.idCurso);
        
        alert('Notas guardadas con éxito!');

    } catch (error) {
        if (!error.message.includes('Nota fuera de rango.')) {
            console.error('Error al guardar notas:', error);
            alert(`Error al guardar notas: ${error.message}`);
        }
    } finally {
        saveGradesBtn.disabled = false;
        saveGradesBtn.textContent = 'Guardar Todas las Notas';
    }
};


// ==========================================================
// 4. INICIALIZACIÓN Y EVENTOS
// ==========================================================
document.addEventListener('DOMContentLoaded', () => {
    // Cargar datos de autenticación desde el almacenamiento local
    jwtToken = localStorage.getItem('token');
    try {
        const storedUser = JSON.parse(localStorage.getItem('currentUser'));
        currentUser = storedUser;
    } catch (e) {
        console.error('Error al parsear currentUser:', e);
        currentUser = null;
    }
    
    const userRole = currentUser && (currentUser.Rol || currentUser.rol) ? (currentUser.Rol || currentUser.rol).toLowerCase().trim() : '';

    // 1. Validación de acceso (Solo Profesor o Admin)
    if (!currentUser || (userRole !== 'profesor' && userRole !== 'administrador') || !jwtToken) {
        alert('Acceso denegado. Se requiere ser Profesor/Administrador e iniciar sesión correctamente.');
        localStorage.removeItem('token');
        localStorage.removeItem('currentUser');
        window.location.href = 'login para acceder.html';
        return;
    }
    
    // 2. Mensaje de bienvenida
    const fullName = currentUser.Nombre_Apellido || currentUser.nombre_apellido;
    document.getElementById('welcome-message').textContent = `Bienvenido(a) ${userRole} ${fullName || currentUser.DNI}`;

    // 3. Cargar las asignaciones al inicio
    loadAssignments();

    // 4. Evento: Al cambiar la asignación
    assignmentSelect.addEventListener('change', (e) => {
        const selectedOption = e.target.options[e.target.selectedIndex];
        const idAsignacion = selectedOption.value;

        if (idAsignacion && idAsignacion !== '') {
            const courseName = selectedOption.dataset.course;
            const subjectName = selectedOption.dataset.subject;
            const idMateria = selectedOption.dataset.idMateria; 
            const idCurso = selectedOption.dataset.idCurso; // Leemos ID_curso
            
            // Pasamos todos los datos relevantes a loadStudentsAndGrades
            loadStudentsAndGrades(idAsignacion, subjectName, courseName, idMateria, idCurso);
        } else {
            gradesManager.style.display = 'none';
        }
    });

    // 5. Evento: Botón Guardar Notas
    saveGradesBtn.addEventListener('click', saveGrades);

    // 6. Evento: Logout
    document.getElementById('logout-btn').addEventListener('click', () => {
        localStorage.removeItem('token'); // Limpia el token
        localStorage.removeItem('currentUser'); // Limpia el usuario
        window.location.href = 'login para acceder.html'; // Redirige al login
    });
});