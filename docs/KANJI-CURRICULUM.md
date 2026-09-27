# Currículo ampliado de kanji

## Alcance

El conjunto básico contiene exactamente los **2,136 Jōyō kanji** de la lista
oficial vigente. Esta lista define el alcance de uso común, pero no es un
ranking de frecuencia ni una escala automática de dificultad.

Después del conjunto básico, la aplicación ofrece una ampliación con todos los
caracteres de KANJIDIC2 que:

1. no pertenecen al conjunto Jōyō;
2. tienen al menos una lectura japonesa `ja_kun` o `ja_on`;
3. tienen al menos un significado español verificable;
4. pasan los contratos `Kanji`, `TargetReading`, `MeaningEs` y
   `validateKanjiRecords`.

Con la versión KANJIDIC2 `2026-268`, el resultado es:

| Conjunto | Registros |
| --- | ---: |
| Jōyō básico | 2,136 |
| Ampliación válida | 442 |
| Total utilizable | 2,578 |
| Excluidos con motivo documentado | 10,530 |

Los registros excluidos se enumeran en
`docs/data/kanji-exclusions.json`. No se muestran como ejercicios ni se marcan
como completados.

## Fuentes y licencia

- El alcance oficial de 2,136 caracteres procede de la [Agencia de Asuntos
  Culturales de Japón](https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/pdf/joyokanjihyo_20101130.pdf).
- Caracteres, grados, lecturas y significados proceden de
  [KANJIDIC2](https://www.edrdg.org/kanjidic/kanjd2index_legacy.html), EDRDG,
  bajo CC BY-SA 4.0.
- KANJIDIC2 identifica los grados `1` a `6` y `8` como Jōyō; la importación
  comprueba que produzcan exactamente 2,136 caracteres únicos.
- Para 73 incorporaciones Jōyō que aún carecen de `m_lang="es"`, el archivo
  `scripts/data/joyo-spanish-supplement.json` conserva una adaptación española
  explícita y revisable de las glosas inglesas incluidas en el mismo registro
  de KANJIDIC2. No se generan traducciones durante el build de la app.

La adaptación y los archivos derivados mantienen la atribución y se deben
redistribuir bajo CC BY-SA 4.0 o una licencia compatible.

## Política de orden

Los diez kanji originales conservan sus IDs y posiciones para no invalidar el
progreso instalado. Sus lecturas solo cambian cuando una corrección pedagógica
revisada lo exige; actualmente 大 y 小 usan las formas naturales `ookii` y
`chiisai`, y 金 usa `kin` para la lectura de carácter asociada a «oro».
El resto se ordena de forma estable:

1. grado escolar KANJIDIC2 (`1` a `6`, después `8`);
2. campo `freq` ascendente cuando está disponible;
3. punto de código Unicode ascendente como desempate.

La ampliación se coloca después de los 2,136 Jōyō y usa `freq` y Unicode con el
mismo desempate. Esta secuencia es pedagógica y determinista; no se presenta
como una clasificación científica exacta de frecuencia o dificultad.

## Identificadores y lectura objetivo

- ID estable: `kanji-u<codepoint Unicode hexadecimal en minúsculas>`.
- Lectura predeterminada: primera `ja_kun` que pueda escribirse como palabra
  independiente sin okurigana (`.` o `-` en KANJIDIC2). Si todas las lecturas
  kun requieren okurigana, se usa la primera `ja_on`. Las excepciones revisadas
  pueden conservar una forma kun completa (`でる`, `はいる`, `あおい`) o una
  lectura standalone de JMdict cuando esa es la forma natural del significado
  mostrado. Así, por ejemplo, 学 se presenta como `gaku`, no como el verbo
  incompleto `manabu` (`まな.ぶ`).
- Los dos Jōyō sin lectura independiente ni on’yomi en la fuente (`込` y `匂`)
  conservan necesariamente su única lectura kun con okurigana como excepción
  identificada `OKURIGANA_ONLY_KUN`. Deben trasladarse a ejercicios que muestren
  `込む` y `匂う` cuando se implemente la sección de vocabulario; no se usan como
  precedente para seleccionar verbos en los demás kanji.
- Algunas excepciones pedagógicas conservan una palabra completa con okurigana
  cuando corresponde exactamente al significado individual mostrado. `大` se
  practica como `大きい` (`ookii`, grande) y `小` como `小さい` (`chiisai`,
  pequeño). Sus lecturas on’yomi `dai` y `shou` se enseñan en contexto mediante
  palabras como `大学` y `小学校` en la sección de compuestos.
- Excepciones pedagógicas: `scripts/data/target-reading-overrides.json` fija
  lecturas de uso habitual cuando la primera lectura del diccionario no es una
  respuesta apropiada para el significado mostrado. Para los numerales se usan
  `ichi`, `ni`, `san`, `yon`, `go`, `roku`, `nana`, `hachi`, `kyuu`, `juu`,
  `hyaku`, `sen` y `man`; además se aceptan `shi`, `shichi` y `ku` donde
  corresponde. También se presenta 円 como `en` cuando su significado principal
  es «yen», en lugar del adjetivo `marui`. El importador verifica cada lectura
  contra KANJIDIC2 o, cuando la excepción está marcada como
  `source: "JMdict"`, contra el informe de vocabulario standalone.
- Auditoría: `docs/data/kanji-reading-audit.json` registra para cada kanji la
  lectura elegida, todas las lecturas japonesas de origen y si la decisión fue
  una excepción revisada, una lectura kun independiente, una lectura on o uno
  de los registros iniciales preservados. Las 159 excepciones actuales están
  declaradas en `scripts/data/target-reading-overrides.json`; 18 están
  verificadas además contra JMdict y cubiertas por pruebas.
- La auditoría léxica complementaria
  `docs/data/kanji-vocabulary-audit.json`, generada con
  `npm run data:audit-kanji -- <JMdict.gz>`, contrasta los objetivos con
  palabras independientes de JMdict. Los 16 avisos clasificados como
  `REVIEWED` (`小`, `出`, `入`, `内`, `米`, `験`, `兵`, `証`, `故`, `眼`, `値`,
  `敵`, `虚`, `洞`, `痴`, `蒼`) están documentados en
  `scripts/data/reviewed-vocabulary-warnings.json`: son formas léxicas,
  adjetivales o verbales completas, o lecturas válidas en compuestos, no
  correspondencias sin revisar.
- Romaji: Hepburn producido por `wanakana`, retirando únicamente las marcas de
  okurigana `.` y `-` antes de transliterar.
- Significado principal: primera glosa española; las restantes se guardan como
  `meaningEs.alternatives`.
- Cuando un kanji tiene lecturas distintas para significados distintos, la
  lectura objetivo debe corresponder al significado principal. No se registran
  como equivalencias respuestas que pertenecen a otra acepción: por ejemplo,
  本 usa `hon` para «libro» y reserva `moto` para «origen/base».
- Una palabra que contiene varios kanji no se registra como lectura de uno de
  sus caracteres. 名 usa `na` para «nombre»; `namae` corresponde a la palabra
  名前 (`名` + `前`) y se enseñará en la sección de vocabulario/compuestos.
- La tarjeta individual muestra una lectura objetivo, no una pronunciación
  universal del carácter. Las otras lecturas pueden aparecer en otras palabras
  o según la acepción; por eso las palabras compuestas se practican por
  separado.
- `priority`: `50`, valor neutral del contrato existente; no implica una
  medición de dificultad.

## Desbloqueo

El usuario comienza con los diez registros históricos. Primero debe haber
respondido al menos una vez cada uno, de modo que una selección repetida no
permita saltarse la vuelta inicial. Después se desbloquea un kanji nuevo por
cada cinco respuestas correctas acumuladas. Los conteos de progreso existentes
son la fuente de verdad, por lo que cerrar o actualizar la aplicación no vuelve
a bloquear caracteres ya alcanzados ni reinicia respuestas anteriores.

## Actualización reproducible

1. Descargar `https://www.edrdg.org/kanjidic/kanjidic2.xml.gz`.
2. Ejecutar `npm run data:import-kanji -- <ruta-al-archivo.gz>`.
3. Revisar el resumen y la suma SHA-256 de `kanji.catalog.meta.json`.
4. Ejecutar las pruebas del catálogo, `npm test`, `npm run build` y
   `git diff --check`.
5. Revisar cualquier variación en conteos, exclusiones o en los 73 suplementos
   antes de distribuir una nueva versión.

El importador también puede descargar la versión actual si se ejecuta sin una
ruta, pero para una publicación se recomienda conservar la descarga verificada
y pasarla explícitamente.
