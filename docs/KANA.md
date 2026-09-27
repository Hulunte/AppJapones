# Hiragana y katakana

La aplicación mantiene los silabarios separados del progreso de kanji y del
vocabulario compuesto. Cada catálogo contiene 104 entradas:

- 46 signos básicos modernos;
- 25 variantes con *dakuten* o *handakuten*;
- 33 combinaciones contraídas frecuentes con `ゃ/ゅ/ょ` o `ャ/ュ/ョ`.

La respuesta principal usa romanización Hepburn (`shi`, `chi`, `tsu`, `fu`,
`sha`, `cha`, etc.). Se admiten únicamente equivalencias declaradas, como
`si`, `ti`, `tu`, `hu`, y alternativas explícitas para `ぢ/ヂ` y `づ/ヅ`.

`を/ヲ` se presenta como `wo` y también acepta `o`, pronunciación habitual de
la partícula. Los signos pequeños, la geminación con `っ/ッ` y la prolongación
vocálica con `ー` dependen del contexto de una palabra y no se evalúan como una
lectura independiente.

Las tablas sirven como consulta libre. Las prácticas de hiragana y katakana
mantienen progreso independiente y persistente. Cada signo aparece primero en
una pantalla de exposición con su lectura. Los signos se desbloquean en bloques
de tres; después de presentar un bloque, sus integrantes entran en una práctica
aleatoria con los signos vistos anteriormente. Cada signo se considera aprendido
tras tres aciertos consecutivos y, al dominar el bloque activo, se presenta el
siguiente bloque del catálogo.

Una respuesta incorrecta reinicia la racha del signo y aumenta su prioridad en
los repasos posteriores. Siempre que haya alternativas se evita repetir el
mismo signo de inmediato. Cuando todo el silabario está aprendido, la práctica
continúa indefinidamente con una mezcla aleatoria de sus 104 entradas.

Este estado se guarda en la base IndexedDB `app-japones-kana`, separado por
silabario y sin escribir en `kanjiProgress` ni alterar el aprendizaje de kanji.
