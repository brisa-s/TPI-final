/* --- Lógica de JavaScript para la interactividad de la página --- */

// ==========================================================
// CONFIGURACIÓN DE URLS
// ==========================================================
const BASE_API_URL = 'http://localhost:3000/api';
const API_URL_ALL_USERS = `${BASE_API_URL}/users/all`;
const API_URL_CRUD_USERS = `${BASE_API_URL}/users`;
const API_URL_CURSOS = `${BASE_API_URL}/cursos`;
const API_URL_PROFESORES = `${BASE_API_URL}/profesores`;
const API_URL_MATERIAS = `${BASE_API_URL}/materias`;
const API_URL_ASIGNACIONES = `${BASE_API_URL}/asignaciones`; // Base: /api/asignaciones

let availableCourses = []; 
let availableTeachers = [];
let availableSubjects = [];
let isEditingUser = false; 
let currentEditingUserId = null; 

// ==========================================================
// ELEMENTOS DEL DOM
// ==========================================================
const addUserBtn = document.getElementById('add-user-btn');
const newUserForm = document.getElementById('new-user-form');
const saveUserBtn = document.getElementById('save-new-user-btn');
const userTableBody = document.getElementById('user-table-body');
const newRolSelect = document.getElementById('new-rol');
const newCourseGroup = document.getElementById('new-course-group');
const newUserTitle = document.getElementById('new-user-title');
const logoutBtn = document.getElementById('logout-btn');

// Elementos de Asignaciones
const addAssignmentBtn = document.getElementById('add-assignment-btn');
const newAssignmentForm = document.getElementById('new-assignment-form');
const saveAssignmentBtn = document.getElementById('save-new-assignment-btn');
const assignmentsTableBody = document.getElementById('assignments-table-body');
const assignmentProfesorSelect = document.getElementById('assignment-profesor');
const assignmentMateriaSelect = document.getElementById('assignment-materia');
const assignmentCursoSelect = document.getElementById('assignment-curso');

// Elementos de Navegación
const navUsersBtn = document.getElementById('nav-users');
const navAssignmentsBtn = document.getElementById('nav-assignments');
const sectionUsers = document.getElementById('section-users');
const sectionAssignments = document.getElementById('section-assignments');


// ==========================================================
// UTILIDADES: TOKEN Y LLAMADA API CENTRALIZADA 🔑
// ==========================================================

// Función centralizada para realizar llamadas a la API con autenticación
const fetchApiData = async (url, options = {}) => {
    const token = localStorage.getItem('token'); 
    
    if (!token) {
        throw new Error('No se encontró el token de autenticación. Inicie sesión.'); 
    }

    const defaultHeaders = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` // Incluye el token JWT
    };

    const config = {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers 
        }
    };

    try {
        const response = await fetch(url, config); 

        if (response.status === 401 || response.status === 403) {
            localStorage.removeItem('token');
            localStorage.removeItem('currentUser');
            alert('Acceso denegado o sesión inválida. Redirigiendo al login.');
            window.location.href = 'login para acceder.html';
            return null;
        }

        if (response.ok) {
            const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('application/json')) {
                 return await response.json();
            }
            return {}; 
        }
        
        // Manejo de errores 4xx/5xx
        let errorBody = {};
        try {
            errorBody = await response.json();
        } catch (e) {
            // Error sin cuerpo JSON (ej: si el servidor cae o devuelve HTML)
            throw new Error(`Error en la solicitud: ${response.status} ${response.statusText}`);
        }
        throw new Error(errorBody.message || `Error en la solicitud: ${response.status}`);

    } catch (error) {
        console.error(`Error en la llamada a ${url}:`, error);
        throw error;
    }
};

// ==========================================================
// FUNCIONES AUXILIARES Y CARGA DE DROPDOWNS
// ==========================================================

// Función auxiliar para poblar un dropdown
const populateDropdown = (selectElement, data, valueKey, textKey, defaultText = '-- Seleccionar --') => {
    if (!selectElement) return;

    selectElement.innerHTML = `<option value="">${defaultText}</option>`;
    if (Array.isArray(data)) {
        data.forEach(item => {
            const option = document.createElement('option');
            // 🚀 CORRECCIÓN CLAVE: Aseguramos que el valor sea una cadena del ID.
            // Esto previene errores de tipo si el ID es 0 o un número que JavaScript malinterpreta.
            option.value = String(item[valueKey]); 
            option.textContent = item[textKey];
            selectElement.appendChild(option);
        });
    }
};

// 1. Cargar Cursos
const fetchCourses = async () => {
    try {
        availableCourses = await fetchApiData(API_URL_CURSOS); 
    } catch (error) {
        console.error('Error al cargar datos de Cursos:', error);
        availableCourses = []; 
        alert(`Error al cargar Cursos: ${error.message}`);
    }
};

// 2. Cargar datos para Asignaciones (Profesores, Materias y Cursos)
const fetchAndPopulateAssignmentDropdowns = async () => {
    // Cargar Profesores
    try {
        availableTeachers = await fetchApiData(API_URL_PROFESORES); // Requiere isAdmin
        populateDropdown(assignmentProfesorSelect, availableTeachers, 'ID_usuario', 'Nombre_Apellido', 'Seleccione Profesor');
    } catch (error) {
        console.error('Error al cargar Profesores:', error);
        assignmentProfesorSelect.innerHTML = '<option value="">ERROR (Profesor)</option>';
        alert(`Error al cargar Profesores: ${error.message}`);
    }

    // Cargar Materias
    try {
        availableSubjects = await fetchApiData(API_URL_MATERIAS); // Accesible con token
        populateDropdown(assignmentMateriaSelect, availableSubjects, 'ID_Materia', 'Nombre_Materia', 'Seleccione Materia');
    } catch (error) {
        console.error('Error al cargar Materias:', error);
        assignmentMateriaSelect.innerHTML = '<option value="">ERROR (Materia)</option>';
        alert(`Error al cargar Materias: ${error.message}`);
    }
        
    // Cargar Cursos
    if (availableCourses.length > 0) {
        // Usa la función mejorada
        populateDropdown(assignmentCursoSelect, availableCourses, 'ID_curso', 'Nombre_Curso', 'Seleccione Curso'); 
    } else {
        assignmentCursoSelect.innerHTML = '<option value="">ERROR (Cursos no cargados)</option>';
    }
};


// ==========================================================
// FUNCIONES CRUD ASIGNACIONES
// ==========================================================

// Función para guardar una nueva asignación (REVISADA)
const saveAssignment = async () => {
    const ID_profesor = assignmentProfesorSelect.value;
    const ID_materia = assignmentMateriaSelect.value;
    // 💡 REFUERZO: Obtenemos el valor de la lista de cursos
    const ID_curso = assignmentCursoSelect.value; 
    
    // Si la corrección en populateDropdown funcionó, esta validación debe atrapar un valor vacío
    if (!ID_profesor || !ID_materia || !ID_curso) {
        alert('Debe seleccionar un Profesor, una Materia y un Curso. El curso no se cargó correctamente.');
        return;
    }

    const assignmentData = {
        ID_profesor: parseInt(ID_profesor), 
        ID_materia: parseInt(ID_materia),
        // 💡 REFUERZO: Nos aseguramos de parsear el ID a entero antes de enviar, 
        // aunque el backend también debería manejarlo.
        ID_curso: parseInt(ID_curso) 
    };
    
    // DEBUGGING FINAL (por si acaso el problema fuera el parseo)
    if (isNaN(assignmentData.ID_curso)) {
        console.error("Error de parseo: El ID_curso no es un número. Valor original:", ID_curso);
        alert("Error de datos: El ID del curso no es válido. Intente de nuevo.");
        return;
    }
    
    try {
        const result = await fetchApiData(API_URL_ASIGNACIONES, {
            method: 'POST',
            body: JSON.stringify(assignmentData)
        });

        alert(result.message || 'Asignación creada exitosamente.');
        
        assignmentProfesorSelect.value = '';
        assignmentMateriaSelect.value = '';
        assignmentCursoSelect.value = '';
        
        loadAssignmentsTable(); 

    } catch (error) {
        console.error('Error al guardar asignación:', error);
        // El mensaje de error del backend ahora debería ser más específico
        alert(`Error al guardar la asignación: ${error.message}`);
    }
};

// Función para eliminar una asignación (sin cambios)
const deleteAssignment = async (idAsignacion, name) => {
    if (!confirm(`¿Está seguro de eliminar la asignación: ${name}?`)) {
        return;
    }
    try {
        await fetchApiData(`${API_URL_ASIGNACIONES}/${idAsignacion}`, {
            method: 'DELETE'
        });

        alert('Asignación eliminada con éxito.');
        loadAssignmentsTable(); 
    } catch (error) {
        console.error('Error al eliminar asignación:', error);
        alert(`Error al eliminar la asignación: ${error.message}`);
    }
};

// Función para cargar y renderizar la tabla de asignaciones (sin cambios)
const loadAssignmentsTable = async () => {
    assignmentsTableBody.innerHTML = '<tr><td colspan="5">Cargando asignaciones...</td></tr>';
    
    try {
        // 💡 Llama a la ruta /api/asignaciones/all
        const assignments = await fetchApiData(`${API_URL_ASIGNACIONES}/all`); 
        
        assignmentsTableBody.innerHTML = '';
        if (!assignments || assignments.length === 0) {
            assignmentsTableBody.innerHTML = '<tr><td colspan="5">No hay asignaciones registradas.</td></tr>';
            return;
        }

        assignments.forEach(assign => {
            const row = assignmentsTableBody.insertRow();
            row.insertCell().textContent = assign.ID_asignacion; 
            row.insertCell().textContent = assign.Profesor; 
            row.insertCell().textContent = assign.Materia; 
            row.insertCell().textContent = assign.Curso; 
            
            const actionsCell = row.insertCell();

            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = 'Eliminar';
            deleteBtn.className = 'action-btn danger';
            deleteBtn.onclick = () => deleteAssignment(assign.ID_asignacion, `${assign.Profesor} - ${assign.Materia} - ${assign.Curso}`);
            actionsCell.appendChild(deleteBtn);
        });

    } catch (error) {
        console.error('Error al cargar asignaciones:', error);
        assignmentsTableBody.innerHTML = `<tr><td colspan="5">Error al cargar la lista de asignaciones: ${error.message}</td></tr>`;
    }
};


// ==========================================================
// FUNCIONES CRUD USUARIOS (sin cambios)
// ==========================================================

// Función para renderizar la tabla de usuarios
const renderUserTable = (users) => {
    userTableBody.innerHTML = '';
    if (users.length === 0) { 
        userTableBody.innerHTML = '<tr><td colspan="7">No hay usuarios registrados.</td></tr>';
        return;
    }

    const currentUser = JSON.parse(localStorage.getItem('currentUser'));

    users.forEach(user => {
        const row = userTableBody.insertRow();
        
        row.insertCell().textContent = user.ID_usuario; 
        row.insertCell().textContent = user.DNI; 
        row.insertCell().textContent = user.Nombre_Apellido; 
        row.insertCell().textContent = (user.Rol || user.rol).toUpperCase(); 
        row.insertCell().textContent = user.Nombre_Curso || 'N/A'; // Usa Nombre_Curso si está disponible
        
        const passwordCell = row.insertCell();
        passwordCell.textContent = '********'; 
        passwordCell.title = 'Contraseña no visible'; 
        
        const actionsCell = row.insertCell();

        const editBtn = document.createElement('button');
        editBtn.textContent = 'Editar';
        editBtn.className = 'action-btn secondary';
        editBtn.onclick = () => editUser(user);
        actionsCell.appendChild(editBtn);
        
        if (currentUser && currentUser.ID_usuario !== user.ID_usuario) {
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = 'Eliminar';
            deleteBtn.className = 'action-btn danger';
            deleteBtn.onclick = () => deleteUser(user.ID_usuario, user.Nombre_Apellido);
            actionsCell.appendChild(deleteBtn);
        }
    });
};

// Función para cargar los usuarios
const loadUsersTable = async () => {
    userTableBody.innerHTML = '<tr><td colspan="7">Cargando usuarios...</td></tr>';
    
    try {
        const users = await fetchApiData(API_URL_ALL_USERS); // Llama a /api/users/all
        renderUserTable(users); 

    } catch (error) {
        console.error('Error al cargar usuarios:', error);
        userTableBody.innerHTML = `<tr><td colspan="7">Error al cargar la lista de usuarios: ${error.message}</td></tr>`;
    }
};

// Función para eliminar un usuario
const deleteUser = async (idUsuario, name) => {
    if (!confirm(`¿Está seguro de eliminar al usuario: ${name}?`)) {
        return;
    }
    try {
        await fetchApiData(`${API_URL_CRUD_USERS}/${idUsuario}`, {
            method: 'DELETE'
        });

        alert('Usuario eliminado con éxito.');
        loadUsersTable(); 
    } catch (error) {
        console.error('Error al eliminar usuario:', error);
        alert(`Error al eliminar el usuario: ${error.message}`);
    }
};

// Función para editar un usuario
const editUser = (user) => {
    isEditingUser = true;
    currentEditingUserId = user.ID_usuario;
    newUserTitle.textContent = `Editar Usuario: ${user.Nombre_Apellido}`;
    
    // Mostrar formulario
    newUserForm.classList.remove('hidden');
    
    // Rellenar campos
    document.getElementById('new-dni').value = user.DNI;
    document.getElementById('new-dni').disabled = true; // No permite editar el DNI en edición
    document.getElementById('new-nombre-apellido').value = user.Nombre_Apellido;
    document.getElementById('new-rol').value = (user.Rol || user.rol).toLowerCase();
    
    // Mostrar el campo de contraseña, pero dejarlo vacío
    document.getElementById('password-group').style.display = 'block';
    document.getElementById('new-password').required = false; 
    document.getElementById('new-password').value = ''; 

    // Manejar el campo de curso para alumnos
    if ((user.Rol || user.rol).toLowerCase() === 'alumno') {
        newCourseGroup.style.display = 'block';
        document.getElementById('new-course').value = user.ID_curso || '';
    } else {
        newCourseGroup.style.display = 'none';
        document.getElementById('new-course').value = '';
    }
    
    // Mover la vista al formulario de edición
    newUserForm.scrollIntoView({ behavior: 'smooth' });
};


// Función para guardar (crear o editar) un usuario
const saveUser = async (event) => {
    event.preventDefault();

    const dni = document.getElementById('new-dni').value.trim();
    const nombre_apellido = document.getElementById('new-nombre-apellido').value.trim();
    const rol = document.getElementById('new-rol').value;
    const password = document.getElementById('new-password').value;
    const id_curso = document.getElementById('new-course').value; 

    if (!dni || !nombre_apellido || !rol || (!isEditingUser && !password)) {
        alert('Por favor, complete todos los campos obligatorios.');
        return;
    }
    
    if (rol === 'alumno' && !id_curso) {
        alert('Debe seleccionar un curso para el alumno.');
        return;
    }
    
    let userData = { 
        nombre_apellido, 
        rol, 
        password, 
        ID_curso: id_curso || null 
    };
    
    let url = API_URL_CRUD_USERS;
    let method = 'POST';

    if (isEditingUser) {
        url = `${API_URL_CRUD_USERS}/${currentEditingUserId}`;
        method = 'PUT';
        
        // Si no se proporciona nueva contraseña, no la enviamos al backend
        if (!password) {
            delete userData.password;
        }
        
    } else {
        // Al crear un usuario (POST), el DNI es obligatorio y va en el cuerpo
        userData.DNI = dni; 
    }

    try {
        const result = await fetchApiData(url, {
            method: method,
            body: JSON.stringify(userData)
        });

        alert(result.message || 'Usuario guardado exitosamente.');
        newUserForm.reset();
        newUserForm.classList.add('hidden');
        loadUsersTable(); 

    } catch (error) {
        console.error('Error al guardar usuario:', error);
        alert(`Error al guardar el usuario: ${error.message}`);
    }
};


// ==========================================================
// FUNCIÓN DE NAVEGACIÓN (sin cambios)
// ==========================================================

// Función para manejar la navegación entre secciones
const setupNavigation = () => {
    const navigateTo = (sectionToShow) => {
        sectionUsers.classList.add('hidden');
        sectionAssignments.classList.add('hidden');

        navUsersBtn.classList.remove('active');
        navAssignmentsBtn.classList.remove('active');

        if (sectionToShow === 'users') {
            sectionUsers.classList.remove('hidden');
            navUsersBtn.classList.add('active');
        } else if (sectionToShow === 'assignments') {
            sectionAssignments.classList.remove('hidden');
            navAssignmentsBtn.classList.add('active');
            loadAssignmentsTable(); // Llama a la carga cuando se navega a esta sección
        }
    };

    navUsersBtn.addEventListener('click', () => navigateTo('users'));
    navAssignmentsBtn.addEventListener('click', () => navigateTo('assignments'));
    
    navigateTo('users'); // Inicia en la sección de usuarios
};


// ==========================================================
// INICIALIZACIÓN Y EVENTOS (sin cambios)
// ==========================================================

async function initializeAdminPanel() {
    // 1. Cargar Cursos (BASE)
    await fetchCourses();
    // Usa la función mejorada para poblar el dropdown de usuarios
    populateDropdown(document.getElementById('new-course'), availableCourses, 'ID_curso', 'Nombre_Curso', 'Seleccione Curso');
    
    // 2. Cargar Usuarios
    await loadUsersTable();

    // 3. Cargar datos para ASIGNACIONES
    await fetchAndPopulateAssignmentDropdowns(); 
    
    // 4. CONFIGURAR NAVEGACIÓN
    setupNavigation();

    // Eventos CRUD de Usuarios
    addUserBtn.addEventListener('click', () => {
        newUserForm.classList.remove('hidden'); 
        isEditingUser = false;
        currentEditingUserId = null;
        newUserTitle.textContent = 'Añadir Nuevo Usuario';
        newUserForm.reset();
        newCourseGroup.style.display = 'none';
        document.getElementById('password-group').style.display = 'block';
        document.getElementById('new-password').required = true; 
        document.getElementById('new-dni').disabled = false;
    });
    saveUserBtn.addEventListener('click', saveUser); 
    
    // Mostrar/ocultar el curso en el formulario de usuario
    newRolSelect.addEventListener('change', (e) => {
        if (e.target.value === 'alumno') {
            newCourseGroup.style.display = 'block';
        } else {
            newCourseGroup.style.display = 'none';
            document.getElementById('new-course').value = ''; 
        }
    });

    // Eventos CRUD de Asignaciones
    addAssignmentBtn.addEventListener('click', () => {
        newAssignmentForm.classList.toggle('hidden');
    });
    saveAssignmentBtn.addEventListener('click', saveAssignment); 
    
    // 5. Logout
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('token'); 
        localStorage.removeItem('currentUser');
        window.location.href = 'login para acceder.html';
    });
}

// Ejecución al cargar el DOM
document.addEventListener('DOMContentLoaded', async () => {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    const token = localStorage.getItem('token');
    
    const userRole = currentUser && (currentUser.Rol || currentUser.rol) ? (currentUser.Rol || currentUser.rol).toLowerCase().trim() : '';

    if (userRole === 'administrador' && token) { 
        document.getElementById('user-info').textContent = `Administrador: ${currentUser.Nombre_Apellido || currentUser.nombre_apellido || 'Usuario'} (DNI: ${currentUser.DNI})`;
        await initializeAdminPanel();
    } else {
        alert('Acceso denegado. Se requiere ser Administrador e iniciar sesión correctamente.');
        localStorage.removeItem('token');
        localStorage.removeItem('currentUser');
        window.location.href = 'login para acceder.html';
    }
});