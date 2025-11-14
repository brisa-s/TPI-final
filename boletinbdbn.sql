-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 02-10-2025 a las 18:20:58
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `boletinbdbn`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cursos`
--

CREATE TABLE `cursos` (
  `ID_curso` int(11) NOT NULL,
  `Nombre_Curso` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cursos`
--

INSERT INTO `cursos` (`ID_curso`, `Nombre_Curso`) VALUES
(1, '7mo 1ra'),
(2, '7mo 2da'),
(3, '7mo 3ra');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `materias`
--

CREATE TABLE `materias` (
  `ID_Materia` int(11) NOT NULL,
  `Nombre_Materia` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `materias`
--

INSERT INTO `materias` (`ID_Materia`, `Nombre_Materia`) VALUES
(6, 'asistencia'),
(11, 'autogestion'),
(5, 'hardware'),
(3, 'Historia'),
(8, 'Inglés'),
(2, 'Lengua'),
(7, 'marco juridico'),
(4, 'Matemática'),
(1, 'Matemáticas'),
(9, 'practicas profesionalizantes'),
(10, 'redes');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `materias_curso`
--

CREATE TABLE `materias_curso` (
  `ID_Materia_Curso` int(11) NOT NULL,
  `ID_Materia` int(11) NOT NULL,
  `ID_Curso` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `materias_curso`
--

INSERT INTO `materias_curso` (`ID_Materia_Curso`, `ID_Materia`, `ID_Curso`) VALUES
(1, 1, 1);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `notas`
--

CREATE TABLE `notas` (
  `ID_Nota` int(11) NOT NULL,
  `ID_usuario` int(11) NOT NULL,
  `ID_Materia` int(11) NOT NULL,
  `p1_1` decimal(4,2) DEFAULT NULL,
  `p1_2` decimal(4,2) DEFAULT NULL,
  `final1` decimal(4,2) DEFAULT NULL,
  `recuperatorio1` decimal(4,2) DEFAULT NULL,
  `p2_1` decimal(4,2) DEFAULT NULL,
  `p2_2` decimal(4,2) DEFAULT NULL,
  `final2` decimal(4,2) DEFAULT NULL,
  `recuperatorio2` decimal(4,2) DEFAULT NULL,
  `Nota_Final_Anual` decimal(4,2) DEFAULT NULL,
  `rec_diciembre` decimal(4,2) DEFAULT NULL,
  `rec_febrero` decimal(4,2) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `profesor_materia`
--

CREATE TABLE `profesor_materia` (
  `ID_Asignacion` int(11) NOT NULL,
  `ID_usuario` int(11) NOT NULL,
  `ID_Materia` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `profesor_materia_curso`
--

CREATE TABLE `profesor_materia_curso` (
  `ID_asignacion` int(11) NOT NULL,
  `ID_profesor` int(11) NOT NULL,
  `ID_curso` int(11) NOT NULL,
  `ID_materia` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `usuarios`
--

CREATE TABLE `usuarios` (
  `ID_usuario` int(11) NOT NULL,
  `Nombre_Apellido` varchar(255) NOT NULL,
  `DNI` varchar(50) NOT NULL,
  `Rol` enum('alumno','profesor','administrador') NOT NULL,
  `Password` varchar(255) NOT NULL,
  `ID_curso` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `usuarios`
--

INSERT INTO `usuarios` (`ID_usuario`, `Nombre_Apellido`, `DNI`, `Rol`, `Password`, `ID_curso`) VALUES
(1, 'brisa valdivia', '46554980', 'alumno', '$2b$10$bZg65EmL0fXUK9gF09x1fe/Ywz/l.Z3TA7bglHL08tqZEBfjfXMCK', 3),
(3, 'Administrador Principal', '00000001', 'administrador', '$2a$12$iPd8y9FYl1.sMW3QRYnqJuA4sYj1MppF9u6KhqF8spuFfTRCpGOPK', NULL),
(4, 'profesor uno', '09876543', 'profesor', '$2b$10$Xoy7hcYn7jd8X/YHxmxlmOlbSnmF0dqKkh9IgFDjZhyE4UxDzVRNi', NULL);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `cursos`
--
ALTER TABLE `cursos`
  ADD PRIMARY KEY (`ID_curso`),
  ADD UNIQUE KEY `Nombre_Curso` (`Nombre_Curso`);

--
-- Indices de la tabla `materias`
--
ALTER TABLE `materias`
  ADD PRIMARY KEY (`ID_Materia`),
  ADD UNIQUE KEY `Nombre_Materia` (`Nombre_Materia`);

--
-- Indices de la tabla `materias_curso`
--
ALTER TABLE `materias_curso`
  ADD PRIMARY KEY (`ID_Materia_Curso`),
  ADD UNIQUE KEY `unique_curso_materia` (`ID_Materia`,`ID_Curso`),
  ADD KEY `ID_Curso` (`ID_Curso`);

--
-- Indices de la tabla `notas`
--
ALTER TABLE `notas`
  ADD PRIMARY KEY (`ID_Nota`),
  ADD UNIQUE KEY `unique_user_materia` (`ID_usuario`,`ID_Materia`),
  ADD KEY `ID_Materia` (`ID_Materia`);

--
-- Indices de la tabla `profesor_materia`
--
ALTER TABLE `profesor_materia`
  ADD PRIMARY KEY (`ID_Asignacion`),
  ADD UNIQUE KEY `unique_profesor_materia` (`ID_usuario`,`ID_Materia`),
  ADD KEY `ID_Materia` (`ID_Materia`);

--
-- Indices de la tabla `profesor_materia_curso`
--
ALTER TABLE `profesor_materia_curso`
  ADD PRIMARY KEY (`ID_asignacion`),
  ADD UNIQUE KEY `uk_profesor_curso_materia` (`ID_profesor`,`ID_curso`,`ID_materia`),
  ADD KEY `ID_curso` (`ID_curso`),
  ADD KEY `ID_materia` (`ID_materia`);

--
-- Indices de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD PRIMARY KEY (`ID_usuario`),
  ADD UNIQUE KEY `DNI` (`DNI`),
  ADD KEY `ID_curso` (`ID_curso`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `cursos`
--
ALTER TABLE `cursos`
  MODIFY `ID_curso` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `materias`
--
ALTER TABLE `materias`
  MODIFY `ID_Materia` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT de la tabla `materias_curso`
--
ALTER TABLE `materias_curso`
  MODIFY `ID_Materia_Curso` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT de la tabla `notas`
--
ALTER TABLE `notas`
  MODIFY `ID_Nota` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `profesor_materia`
--
ALTER TABLE `profesor_materia`
  MODIFY `ID_Asignacion` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `profesor_materia_curso`
--
ALTER TABLE `profesor_materia_curso`
  MODIFY `ID_asignacion` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `usuarios`
--
ALTER TABLE `usuarios`
  MODIFY `ID_usuario` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `materias_curso`
--
ALTER TABLE `materias_curso`
  ADD CONSTRAINT `materias_curso_ibfk_1` FOREIGN KEY (`ID_Materia`) REFERENCES `materias` (`ID_Materia`),
  ADD CONSTRAINT `materias_curso_ibfk_2` FOREIGN KEY (`ID_Curso`) REFERENCES `cursos` (`ID_curso`);

--
-- Filtros para la tabla `notas`
--
ALTER TABLE `notas`
  ADD CONSTRAINT `notas_ibfk_1` FOREIGN KEY (`ID_usuario`) REFERENCES `usuarios` (`ID_usuario`),
  ADD CONSTRAINT `notas_ibfk_2` FOREIGN KEY (`ID_Materia`) REFERENCES `materias` (`ID_Materia`);

--
-- Filtros para la tabla `profesor_materia`
--
ALTER TABLE `profesor_materia`
  ADD CONSTRAINT `profesor_materia_ibfk_1` FOREIGN KEY (`ID_usuario`) REFERENCES `usuarios` (`ID_usuario`),
  ADD CONSTRAINT `profesor_materia_ibfk_2` FOREIGN KEY (`ID_Materia`) REFERENCES `materias` (`ID_Materia`);

--
-- Filtros para la tabla `profesor_materia_curso`
--
ALTER TABLE `profesor_materia_curso`
  ADD CONSTRAINT `profesor_materia_curso_ibfk_1` FOREIGN KEY (`ID_profesor`) REFERENCES `usuarios` (`ID_usuario`) ON DELETE CASCADE,
  ADD CONSTRAINT `profesor_materia_curso_ibfk_2` FOREIGN KEY (`ID_curso`) REFERENCES `cursos` (`ID_curso`) ON DELETE CASCADE,
  ADD CONSTRAINT `profesor_materia_curso_ibfk_3` FOREIGN KEY (`ID_materia`) REFERENCES `materias` (`ID_Materia`) ON DELETE CASCADE;

--
-- Filtros para la tabla `usuarios`
--
ALTER TABLE `usuarios`
  ADD CONSTRAINT `usuarios_ibfk_1` FOREIGN KEY (`ID_curso`) REFERENCES `cursos` (`ID_curso`);
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
