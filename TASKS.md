# TASKS.md

## Reglas generales del proyecto

- Cada tarea debe modificar únicamente los archivos necesarios para cumplir su objetivo.
- Antes de implementar una tarea, inspecciona la estructura actual del proyecto y reutiliza las convenciones existentes.
- No introduzcas frameworks, librerías, servicios externos o dependencias nuevas si no son necesarios para la tarea.
- No inventes datos lingüísticos de kanji. Los datos de kanji, lecturas y significados deben provenir de una fuente definida por el proyecto.
- No implementes características pertenecientes a tareas posteriores.
- Toda tarea debe dejar el proyecto en un estado funcional.
- Ejecuta las pruebas, validaciones, lint y/o typecheck disponibles después de cada cambio relevante.
- Si una tarea no puede completarse sin tomar una decisión arquitectónica no especificada, detén la implementación y documenta el bloqueo en lugar de inventar una solución.
- No elimines funcionalidad existente para completar una tarea.
- No modifiques `TASKS.md` para marcar tareas como completadas; el controlador gestiona el estado de las tareas.

## Fase 0: reconocimiento y arquitectura

- [x] Analizar la estructura actual del proyecto
      Objetivo: identificar el framework, lenguaje, sistema de navegación, almacenamiento, pruebas, configuración y estructura de carpetas existentes.
      Regla: no realizar cambios funcionales en esta tarea; utilizar únicamente las tecnologías ya presentes en el proyecto.
      Entregable: crear o actualizar el archivo `docs/ARCHITECTURE.md` en formato Markdown.
      Contenido mínimo: framework, estructura de carpetas, navegación, almacenamiento, pruebas y ubicación prevista de dominio, datos, lógica de aprendizaje e interfaz.
      Validación: comprobar que `docs/ARCHITECTURE.md` exista y contenga todas esas secciones.
- [x] Definir la plataforma y tecnologías del MVP
      Objetivo: establecer el stack técnico concreto de la aplicación.
      Decisión obligatoria: implementar una aplicación web mobile-first, ejecutable en navegador y preparada para instalarse como PWA.
      Stack obligatorio: - TypeScript. - React. - Vite. - Vitest para pruebas. - Persistencia local mediante IndexedDB.
      Entregable: crear `docs/TECH-STACK.md` en formato Markdown.
      Contenido mínimo: justificación de la plataforma web mobile-first, versiones utilizadas, estructura inicial, comandos de desarrollo, build y pruebas, y esquema de persistencia en IndexedDB.
      Restricciones: - no introducir backend; - no introducir autenticación; - no usar servicios externos; - no usar otra plataforma o framework; - la aplicación debe funcionar sin conexión después de cargar sus recursos.
      Validación: comprobar que el proyecto pueda instalar dependencias, iniciar el servidor de desarrollo, ejecutar pruebas y generar un build de producción.
- [x] Definir la arquitectura base de la aplicación
      Objetivo: establecer una separación clara entre datos de kanji, progreso del usuario, motor de aprendizaje y UI.
      Entregable: actualizar `docs/ARCHITECTURE.md` con las carpetas e interfaces definitivas de cada capa.
      Contenido mínimo: - `src/domain/`: entidades y reglas de dominio. - `src/data/`: datos de kanji y persistencia. - `src/learning/`: selección, repasos y transiciones. - `src/ui/`: pantallas, componentes y navegación. - interfaces entre dominio, datos, aprendizaje e interfaz. - mecanismo concreto de persistencia del progreso.
      Regla: mantener compatibilidad con el stack documentado en `docs/TECH-STACK.md` y no introducir backend ni autenticación.
      Dependencia: completar primero "Definir la plataforma y tecnologías del MVP".
      Validación: comprobar que las carpetas, interfaces y mecanismo de persistencia estén documentados y que la lógica de aprendizaje no dependa directamente de componentes visuales.

## Fase 1: modelo de datos de kanji

- [ ] Crear el modelo de kanji individual
      Objetivo: crear la entidad/modelo que represente un kanji individual.
      Contenido mínimo: carácter kanji, lectura objetivo, significado en español y metadatos necesarios para ordenar su aprendizaje.
      Regla: el modelo puede conservar información adicional sobre lecturas para uso futuro, pero la interfaz MVP no debe mostrar categorías on'yomi/kun'yomi.
      Validación: crear pruebas que comprueben la creación y serialización/deserialización del modelo.

- [ ] Crear el modelo de lectura objetivo
      Objetivo: representar de forma explícita la lectura que el usuario debe recordar para cada unidad de kanji individual.
      Regla: cada unidad de aprendizaje del MVP debe tener una lectura objetivo claramente definida; no pedir al usuario todas las lecturas posibles de un kanji.
      Validación: comprobar mediante pruebas que una unidad de aprendizaje siempre pueda determinar cuál es su lectura objetivo.

- [ ] Implementar normalización de respuestas en romaji
      Objetivo: normalizar la respuesta escrita por el usuario antes de compararla con la lectura objetivo.
      Reglas: ignorar mayúsculas/minúsculas y espacios innecesarios; permitir únicamente equivalencias de romaji que estén explícitamente configuradas por el modelo de datos.
      Regla: no aceptar respuestas aproximadas ni realizar correcciones automáticas que conviertan una respuesta incorrecta en correcta.
      Validación: crear pruebas para respuestas correctas, diferencias de mayúsculas, espacios y respuestas incorrectas.

- [ ] Crear el modelo de significado en español
      Objetivo: almacenar el significado principal en español que se mostrará después de una respuesta correcta.
      Regla: el significado no debe mostrarse como respuesta antes de que el usuario haya completado el ejercicio, excepto durante una fase de aprendizaje en la que la tarea correspondiente lo permita.
      Validación: comprobar que el significado pueda recuperarse correctamente desde los datos del kanji.

- [ ] Definir metadatos de prioridad de kanji
      Objetivo: permitir determinar qué kanji deben introducirse primero.
      Contenido: prioridad/dificultad y cualquier otro dato necesario para ordenar el conjunto inicial.
      Regla: no implementar todavía un sistema complejo de frecuencia si los datos necesarios no existen.
      Validación: comprobar que los kanji puedan ordenarse de forma determinista.

## Fase 2: datos iniciales

- [ ] Definir la fuente de datos lingüísticos
      Objetivo: establecer la fuente de la que procederán los kanji, lecturas y significados.
      Regla: documentar la procedencia y licencia de los datos utilizados.
      Regla: no copiar datos de una fuente cuya licencia no permita su uso en el proyecto.
      Validación: documentación de fuente, licencia y procedimiento de importación.

- [ ] Crear el conjunto inicial de kanji
      Objetivo: incorporar al proyecto un conjunto inicial pequeño y verificable de kanji individuales para probar todo el flujo de aprendizaje.
      Regla: utilizar únicamente datos verificados de la fuente definida.
      Validación: comprobar automáticamente que cada registro tenga carácter, lectura objetivo y significado en español válidos.

- [ ] Crear el sistema de importación/validación de kanji
      Objetivo: validar los datos antes de incorporarlos al conjunto utilizado por la aplicación.
      Validación: una entrada incompleta, duplicada o inválida debe producir un error claro y evitar que los datos corruptos lleguen al conjunto final.

- [ ] Implementar el orden inicial de aprendizaje
      Objetivo: proporcionar al motor de aprendizaje los kanji nuevos siguiendo el orden de prioridad definido por los datos.
      Regla: el orden debe ser determinista.
      Validación: ejecutar una prueba con un conjunto conocido y comprobar que el orden resultante sea el esperado.

## Fase 3: progreso individual del usuario

- [ ] Crear el modelo de progreso de kanji
      Objetivo: almacenar el progreso independiente del usuario para cada unidad de kanji.
      Contenido mínimo: estado, cantidad de respuestas correctas, cantidad de errores, aciertos consecutivos, errores consecutivos, última revisión y próxima revisión.
      Validación: crear pruebas de creación, actualización y persistencia del progreso.

- [ ] Definir los estados de aprendizaje
      Objetivo: definir estados claros para controlar cuánto apoyo recibe el usuario.
      Estados mínimos: nuevo, aprendizaje con kana, aprendizaje sin romaji y repaso.
      Regla: un kanji dominado no debe desaparecer permanentemente; debe poder volver a aparecer mediante repaso.
      Validación: pruebas de transición entre estados mediante respuestas correctas e incorrectas.

- [ ] Implementar transición de ayuda completa a ayuda parcial
      Objetivo: después de la primera exposición, permitir que el usuario pase de ver kanji + kana + romaji + significado a ver kanji + kana y escribir el romaji.
      Regla: la aplicación no debe exigir recuerdo durante la primera exposición.
      Validación: prueba automática del flujo de transición.

- [ ] Implementar transición a recuperación sin kana
      Objetivo: permitir que los kanji que hayan superado la etapa de aprendizaje pasen a ejercicios donde únicamente se muestra el kanji y el usuario debe introducir el romaji.
      Regla: no mostrar automáticamente kana ni romaji en esta etapa.
      Validación: prueba automática que confirme que ambas ayudas están ocultas.

## Fase 4: motor de repasos adaptativos

- [ ] Crear el registro de resultado de una respuesta
      Objetivo: registrar cada intento de respuesta de un kanji.
      Contenido: kanji, respuesta introducida, resultado correcto/incorrecto, fecha/hora y estado de aprendizaje correspondiente.
      Validación: cada intento debe generar un registro consistente y comprobable.

- [ ] Implementar incremento de dificultad después de un error
      Objetivo: hacer que un kanji respondido incorrectamente vuelva a aparecer con mayor frecuencia.
      Regla: un error debe reducir el intervalo de repaso respecto al intervalo que habría correspondido a un acierto.
      Validación: prueba determinista que compare el siguiente intervalo después de un acierto y después de un error.

- [ ] Implementar incremento progresivo del intervalo después de aciertos
      Objetivo: aumentar gradualmente el intervalo de repaso cuando el usuario responde correctamente.
      Regla: los intervalos deben aumentar de forma determinista y estar limitados por valores razonables definidos por el motor.
      Validación: prueba con una secuencia de aciertos que compruebe que los intervalos aumentan.

- [ ] Implementar selección del siguiente kanji
      Objetivo: determinar qué kanji debe mostrarse después de cada ejercicio.
      Prioridad: primero revisar kanji cuyo repaso esté pendiente; después introducir kanji nuevos cuando corresponda.
      Regla: respetar el estado de aprendizaje y la prioridad de los kanji nuevos.
      Validación: pruebas con una colección que contenga kanji nuevos, pendientes y futuros.

- [ ] Evitar repeticiones innecesarias dentro de una sesión
      Objetivo: evitar mostrar repetidamente el mismo kanji cuando existen otros ejercicios pendientes.
      Regla: esta protección no debe impedir que un kanji con errores recientes sea repasado cuando el motor determine que es necesario.
      Validación: prueba de selección con varios kanji disponibles.

- [ ] Hacer determinista el motor de repasos
      Objetivo: permitir reproducir mediante pruebas el resultado del algoritmo de selección y programación.
      Regla: no utilizar aleatoriedad sin una semilla controlable.
      Validación: ejecutar dos veces la misma secuencia y comprobar que produzca el mismo resultado.

## Fase 5: primera exposición del kanji

- [ ] Crear pantalla de primera exposición
      Objetivo: mostrar un kanji nuevo por primera vez.
      Debe mostrar: kanji, lectura en kana, lectura en romaji y significado en español.
      Regla: esta pantalla es informativa; no debe exigir una respuesta correcta.
      Validación: prueba visual o de integración que compruebe la presencia de los cuatro elementos.

- [ ] Implementar navegación desde primera exposición al ejercicio
      Objetivo: permitir que el usuario avance desde la explicación inicial hacia la fase de recuperación con ayuda.
      Regla: el kanji debe quedar registrado como iniciado.
      Validación: comprobar que al avanzar se actualice correctamente el estado del progreso.

## Fase 6: ejercicio con kana

- [ ] Crear ejercicio de kanji con ayuda de kana
      Objetivo: mostrar el kanji y su lectura en kana mientras se oculta el romaji.
      Debe permitir introducir la lectura en romaji.
      Regla: el significado en español no debe utilizarse como pista durante la respuesta.
      Validación: comprobar que kanji y kana sean visibles, mientras romaji y significado permanezcan ocultos durante la respuesta.

- [ ] Implementar entrada de romaji
      Objetivo: proporcionar un campo de entrada optimizado para escribir la lectura del kanji.
      Validación: comprobar foco automático, entrada de texto, envío de respuesta y comportamiento correcto del teclado.

- [ ] Implementar validación de respuesta
      Objetivo: comparar la respuesta del usuario con la lectura objetivo utilizando la normalización definida.
      Validación: respuestas válidas deben producir estado correcto y respuestas inválidas deben producir estado incorrecto.

## Fase 7: ejercicio sin ayudas

- [ ] Crear ejercicio de kanji sin kana
      Objetivo: mostrar únicamente el kanji durante la pregunta y solicitar al usuario la lectura en romaji.
      Regla: no mostrar kana, romaji ni significado antes de responder.
      Validación: prueba de integración que compruebe que las ayudas permanezcan ocultas durante la pregunta.

- [ ] Implementar resultado correcto
      Objetivo: después de una respuesta correcta, mostrar la lectura en romaji y el significado en español.
      Regla: el resultado debe registrar el acierto antes de pasar al siguiente ejercicio.
      Validación: comprobar UI y actualización del progreso.

- [ ] Implementar resultado incorrecto
      Objetivo: después de una respuesta incorrecta, indicar que la respuesta no coincide y mostrar la respuesta correcta de acuerdo con el flujo definido.
      Regla: registrar el error antes de continuar.
      Validación: comprobar que el progreso y el próximo repaso se actualicen después del error.

- [ ] Permitir continuar después del resultado
      Objetivo: proporcionar una transición clara al siguiente ejercicio.
      Regla: el siguiente kanji debe ser seleccionado nuevamente por el motor de aprendizaje y no por la UI.
      Validación: prueba de integración del flujo completo pregunta → respuesta → resultado → siguiente kanji.

## Fase 8: sesión de estudio

- [ ] Crear controlador de sesión de estudio
      Objetivo: coordinar selección de kanji, presentación, respuesta, resultado y actualización del progreso.
      Regla: la UI no debe contener la lógica del algoritmo de repasos.
      Validación: prueba de integración de una sesión con varios kanji.

- [ ] Implementar inicio de sesión
      Objetivo: iniciar una sesión utilizando el motor de selección existente.
      Validación: la sesión debe comenzar con un kanji válido según las reglas de prioridad.

- [ ] Implementar finalización de sesión
      Objetivo: finalizar una sesión sin perder los resultados registrados.
      Regla: el progreso debe persistir incluso si la sesión termina antes de completar todos los ejercicios.
      Validación: prueba de finalización prematura y recuperación del progreso.

- [ ] Implementar recuperación de sesión
      Objetivo: permitir que la aplicación continúe utilizando el progreso persistido después de cerrarse y volver a abrirse.
      Validación: guardar progreso, reiniciar la aplicación y comprobar que el estado anterior continúe disponible.

## Fase 9: progreso del usuario

- [ ] Crear resumen de progreso
      Objetivo: mostrar información básica sobre el avance del usuario.
      Contenido mínimo: kanji aprendidos, kanji en aprendizaje, repasos pendientes y cantidad de errores.
      Regla: los datos deben proceder del progreso real y no de valores simulados.
      Validación: comparar los valores mostrados con los registros de progreso.

- [ ] Crear contador de kanji dominados
      Objetivo: mostrar cuántos kanji han alcanzado el estado de dominio definido por el motor.
      Validación: modificar estados mediante pruebas y comprobar que el contador se actualice.

- [ ] Crear indicador de repasos pendientes
      Objetivo: mostrar cuántos kanji requieren repaso actualmente.
      Validación: comprobar que el contador cambie correctamente al llegar y completar repasos.

## Fase 10: experiencia de usuario

- [ ] Crear onboarding de la metodología
      Objetivo: explicar brevemente al usuario que la aplicación está diseñada para recordar activamente la lectura de los kanji.
      Debe explicar: primero se muestran ayudas, posteriormente se reducen y finalmente el usuario debe recordar la lectura.
      Regla: mantener el texto breve y no enseñar hiragana ni katakana como contenido principal.
      Validación: revisar que el onboarding describa exactamente el flujo implementado.

- [ ] Implementar estados visuales claros de respuesta
      Objetivo: diferenciar claramente pregunta, respuesta correcta y respuesta incorrecta.
      Regla: no depender únicamente del color para comunicar el resultado.
      Validación: revisión visual y prueba de accesibilidad.

- [ ] Optimizar el flujo para teclado móvil
      Objetivo: garantizar que el campo de romaji sea cómodo de utilizar en dispositivos móviles.
      Validación: comprobar foco, apertura del teclado, envío y avance al siguiente ejercicio.

- [ ] Implementar accesibilidad básica
      Objetivo: asegurar tamaños legibles, etiquetas apropiadas y navegación coherente para los elementos interactivos.
      Validación: ejecutar las herramientas de accesibilidad disponibles en el framework.

## Fase 11: calidad y pruebas

- [ ] Crear pruebas unitarias del modelo de kanji
      Objetivo: cubrir creación, validación y serialización del modelo.
      Validación: todas las pruebas deben pasar.

- [ ] Crear pruebas unitarias del motor de aprendizaje
      Objetivo: cubrir estados, aciertos, errores, intervalos y selección del siguiente kanji.
      Validación: incluir como mínimo casos de kanji nuevo, acierto consecutivo, error y repaso pendiente.

- [ ] Crear pruebas de normalización de romaji
      Objetivo: verificar todas las reglas de comparación definidas por el proyecto.
      Validación: incluir respuestas válidas, inválidas y equivalencias explícitamente configuradas.

- [ ] Crear pruebas de integración del flujo de estudio
      Objetivo: comprobar el flujo primera exposición → ejercicio con kana → ejercicio sin kana → resultado → siguiente ejercicio.
      Validación: ejecutar el flujo completo sin intervención manual.

- [ ] Crear pruebas de persistencia del progreso
      Objetivo: comprobar que los resultados sobrevivan al cierre y reapertura de la aplicación.
      Validación: guardar progreso, recargar datos y comparar los estados.

- [ ] Crear validación automática de integridad de datos
      Objetivo: detectar kanji duplicados, lecturas vacías, significados vacíos y referencias inválidas.
      Validación: introducir deliberadamente datos inválidos en fixtures de prueba y comprobar que sean rechazados.

## Fase 12: preparación de producción

- [ ] Revisar configuración de producción
      Objetivo: identificar configuraciones de desarrollo que no deben llegar a la versión de producción.
      Regla: no introducir servicios de analítica, publicidad, autenticación o pagos sin una tarea específica.
      Validación: ejecutar el build de producción disponible en el proyecto.

- [ ] Revisar manejo de errores
      Objetivo: garantizar que errores de datos, almacenamiento o lógica no provoquen cierres inesperados sin información útil.
      Regla: no mostrar información técnica sensible al usuario final.
      Validación: pruebas con datos inválidos y fallos controlados.

- [ ] Ejecutar validación final del MVP
      Objetivo: verificar que el flujo principal de aprendizaje funcione de extremo a extremo.
      Flujo mínimo: abrir aplicación → seleccionar kanji nuevo → primera exposición → ejercicio con kana → responder → resultado → ejercicio sin kana → responder → registrar progreso → programar repaso → cerrar aplicación → abrir aplicación → recuperar progreso.
      Validación: ejecutar el flujo completo y comprobar que todos los resultados coincidan con las reglas definidas en este archivo.

## Fuera del MVP actual

Las siguientes características no deben implementarse hasta que exista una tarea específica para ellas:

- Audio de pronunciación.
- Reconocimiento de escritura a mano.
- Práctica de trazos.
- Modo de vocabulario/kanji compuesto.
- Imágenes asociadas a vocabulario.
- Sincronización entre dispositivos.
- Sistema de cuentas.
- Backend.
- Suscripciones o pagos.
- Publicidad.
- Gamificación avanzada.
- Rankings.
- Funciones sociales.

## Definición de terminado

Una tarea puede considerarse terminada únicamente cuando:

1. Su objetivo está implementado.
2. Se respetaron sus reglas.
3. La validación indicada fue ejecutada.
4. Las pruebas existentes continúan pasando.
5. No se introdujeron cambios ajenos al objetivo de la tarea.
6. El proyecto continúa siendo ejecutable o compilable según corresponda.
