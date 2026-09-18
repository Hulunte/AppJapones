# Arquitectura actual

## Estado del proyecto

El repositorio se encuentra en una fase inicial. No contiene código de
aplicación ni una configuración de plataforma, por lo que no se han definido
todavía framework, lenguaje, sistema de construcción ni gestor de dependencias.
Esta documentación describe únicamente lo que existe y reserva ubicaciones
conceptuales para las capas solicitadas; no crea una arquitectura ni introduce
tecnologías nuevas.

## Framework y lenguaje

- **Framework:** no definido; no hay archivos de proyecto o dependencias de un
  framework de aplicación.
- **Lenguaje de la aplicación:** no definido; aún no hay código de aplicación.
- **Automatización existente:** `ai-dev.ps1` es un script de PowerShell para el
  flujo local de tareas y no forma parte de una aplicación.

## Estructura de carpetas

La raíz del repositorio contiene actualmente:

- `TASKS.md`: backlog y reglas del proyecto.
- `ai-dev.ps1`: automatización local del flujo de tareas.
- `docs/`: documentación del proyecto; contiene este archivo.

No existen todavía carpetas de código fuente, pruebas, datos ni recursos de la
aplicación.

## Navegación

No hay sistema de navegación definido ni pantallas implementadas. La elección
del mecanismo de navegación queda pendiente de que se establezca el framework
de la aplicación en una tarea posterior.

## Almacenamiento

No existe una capa de almacenamiento, base de datos, servicio remoto ni
configuración de persistencia. El mecanismo para conservar los datos de kanji
y el progreso del usuario no está definido todavía.

## Pruebas

No hay código de pruebas, configuración de runner, scripts de validación de la
aplicación ni herramientas de lint o typecheck disponibles en el repositorio.

## Configuración

No hay archivos de configuración de framework, compilación, dependencias,
entorno o despliegue. La única automatización presente es `ai-dev.ps1`.

## Ubicación prevista de las capas

Las siguientes ubicaciones son reservas conceptuales para organizar el código
cuando se defina el framework; no existen como carpetas todavía:

| Capa | Ubicación prevista | Responsabilidad |
| --- | --- | --- |
| Dominio | `src/domain/` | Entidades y reglas independientes de la interfaz. |
| Datos | `src/data/` | Fuente de kanji, validación y persistencia. |
| Lógica de aprendizaje | `src/learning/` | Selección, repaso y transiciones de aprendizaje. |
| Interfaz | `src/ui/` | Pantallas, componentes y navegación. |

La nomenclatura y rutas definitivas deberán adaptarse al framework que se
incorpore, sin mezclar la lógica de aprendizaje con componentes visuales.
