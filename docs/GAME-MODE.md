# Modo juego de agilidad de lectura

## Propósito

El modo juego practica velocidad de reconocimiento después del aprendizaje.
No enseña contenido nuevo y no modifica estados, conteos ni fechas del sistema
de repetición espaciada.

## Contenido elegible

- Un kanji individual es elegible cuando tiene progreso persistido y su estado
  ya no es `new`.
- Una palabra compuesta es elegible después de haber sido respondida al menos
  una vez en la práctica de compuestos.
- Todos los kanji componentes de una palabra también deben haber sido vistos.
- Dos fichas con una misma respuesta aceptada no aparecen simultáneamente.

La respuesta se evalúa con las mismas lecturas canónicas y equivalencias
explícitas que el resto de la aplicación.

## Reglas de la partida

- La partida empieza con tres vidas.
- Las fichas caen mediante una animación lineal nativa del navegador y aceleran
  conforme aumenta la puntuación. La animación no depende de los renderizados
  de React, por lo que los retrasos de WebView no producen saltos. Los
  compuestos reciben un 25 % más de tiempo por su longitud.
- Se muestran como máximo tres fichas; el motor reserva separación horizontal
  y vertical para evitar tarjetas superpuestas.
- Escribir la lectura correcta elimina la ficha más cercana al suelo que
  coincida con la respuesta.
- Cada acierto concede 100 puntos más una bonificación creciente por combo.
- Una ficha que toca el agua consume una vida y reinicia el combo.
- La partida termina al perder las tres vidas.
- Se puede pausar, reanudar, volver al inicio o iniciar otra partida.

## Persistencia

El almacén IndexedDB `gameProgress` conserva:

- puntuación máxima;
- partidas jugadas;
- aciertos y fichas perdidas acumuladas;
- combo máximo;
- identificadores de palabras compuestas ya practicadas.

Este almacén es independiente de `kanjiProgress` y `answerHistory`.

## Accesibilidad y dispositivos

El tablero mantiene nombres accesibles para cada ficha, un marcador textual,
control de pausa, entrada etiquetada y botones utilizables con teclado. En
pantallas estrechas los controles se apilan y conservan blancos táctiles. La
preferencia `prefers-reduced-motion` continúa respetando las transiciones CSS;
la partida puede pausarse en cualquier momento.
