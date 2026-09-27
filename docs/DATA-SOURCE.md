# Fuente de datos lingüísticos

## Fuente seleccionada

| Elemento | Decisión |
| --- | --- |
| Proveedor | Electronic Dictionary Research and Development Group (EDRDG) |
| Conjunto | KANJIDIC2, archivo XML de información de kanji |
| URL de descarga | [https://www.edrdg.org/kanjidic/kanjidic2.xml.gz](https://www.edrdg.org/kanjidic/kanjidic2.xml.gz) |
| Documentación y esquema | [Página de KANJIDIC2](https://www.edrdg.org/kanjidic/kanjd2index_legacy.html) y [DTD](https://www.edrdg.org/kanjidic/kanjidic2_dtdh.html) |
| Licencia | [Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es), conforme a la [declaración de licencia de EDRDG](https://www.edrdg.org/edrdg/licence.html) |
| Fecha de consulta | 25 de septiembre de 2026 |

KANJIDIC2 se adopta como la fuente única de los datos lingüísticos del MVP. El
ejemplo oficial de su XML muestra lecturas japonesas `ja_on` y `ja_kun`, además
de significados en español identificados por `m_lang="es"`.

JMdict se utiliza como fuente complementaria para la auditoría léxica y para
validar un conjunto explícito de lecturas standalone curadas. El informe
derivado se guarda en `docs/data/kanji-vocabulary-audit.json`; las excepciones
marcadas con `source: "JMdict"` en
`scripts/data/target-reading-overrides.json` solo se aplican cuando esa lectura
aparece en el informe. Las formas léxicas que la auditoría considera válidas
pero no idénticas a una entrada nominal están documentadas en
`scripts/data/reviewed-vocabulary-warnings.json`. Las demás lecturas objetivo
se validan contra KANJIDIC2.

## Uso permitido y obligaciones

La licencia CC BY-SA 4.0 permite copiar, redistribuir y adaptar el material,
incluso con fines comerciales, siempre que se cumplan la atribución y
CompartirIgual. La declaración de EDRDG aplica expresamente esa licencia a
KANJIDIC2 y exige, para software que incorpore datos del archivo:

- reconocer el uso y la procedencia de KANJIDIC2 en la documentación y en una
  pantalla accesible de fuentes o créditos de la aplicación;
- incluir o enlazar la documentación y la licencia de EDRDG;
- indicar los cambios realizados y distribuir las adaptaciones bajo CC BY-SA
  4.0 o una licencia compatible;
- disponer de un procedimiento de actualización regular desde la versión más
  reciente de la fuente.

Por tanto, **no se incorporará ningún registro a `src/data/` hasta que la
importación incluya esa atribución, los enlaces de licencia y la indicación de
que los datos fueron seleccionados/adaptados para el MVP**. No se importarán
campos con condiciones adicionales, como los códigos SKIP, porque no son
necesarios para el MVP.

## Campos importados

Del XML se usarán únicamente estos campos de cada elemento `character`:

| Campo KANJIDIC2 | Destino previsto | Regla de selección |
| --- | --- | --- |
| `literal` | `character` | Se conserva el único carácter kanji. |
| `reading_meaning/rmgroup/reading[@r_type="ja_on"]` | Lecturas kana candidatas | Se conserva como katakana; no se importan lecturas de otros idiomas. |
| `reading_meaning/rmgroup/reading[@r_type="ja_kun"]` | Lecturas kana candidatas | Se conserva como hiragana y, si existe, el punto de okurigana. |
| `reading_meaning/rmgroup/meaning[@m_lang="es"]` | Significados en español candidatos | Se conserva texto español; no se usa un significado sin `m_lang`, pues implica inglés. |

Cada registro final del MVP elegirá de forma explícita una sola lectura kana y
un solo significado principal entre los candidatos permitidos. El romaji
exigido por el modelo `TargetReading` se transliterará a partir de la lectura
kana elegida. Las lecturas y los significados de las excepciones revisadas se
declaran en `scripts/data/target-reading-overrides.json`; no se generan
traducciones durante el build.

## Procedimiento de importación

1. Antes de descargar, confirmar que la licencia y la declaración de EDRDG
   siguen autorizando el uso previsto y registrar la fecha y la versión del
   archivo de origen.
2. Descargar el archivo XML oficial desde la URL indicada y conservar, fuera
   del catálogo distribuido, su versión, fecha y suma de verificación para
   trazabilidad.
3. Antes de importar, actualizar la auditoría de vocabulario con
   `npm run data:audit-kanji -- <JMdict.gz>`; ese informe valida las
   excepciones que declaran `source: "JMdict"`.
4. Analizar el XML según su DTD; extraer solo `literal`, lecturas `ja_on` y
   `ja_kun`, y significados con `m_lang="es"`.
5. Excluir entradas que no tengan al menos una lectura japonesa en kana y un
   significado en español. No importar `nanori`, pinyin, coreano, inglés,
   códigos SKIP ni otros metadatos no definidos arriba.
6. Para cada kanji seleccionado, revisar los candidatos extraídos y elegir
   explícitamente una lectura kana y un único significado principal en español.
   Generar su romaji a partir de esa lectura mediante la regla declarada para
   la importación y registrar cualquier equivalente aceptado de forma explícita.
7. Si una excepción usa una lectura standalone de JMdict, marcarla con
   `source: "JMdict"`; el importador la contrasta con
   `docs/data/kanji-vocabulary-audit.json` y rechaza lecturas no documentadas.
8. Validar los registros contra el esquema del proyecto antes de escribir el
   conjunto inicial: identificador estable, carácter, lectura objetivo,
   significado español, orden y prioridad válidos, sin duplicados.
9. Al distribuir datos derivados, añadir el reconocimiento de EDRDG/KANJIDIC2,
   el enlace a CC BY-SA 4.0, los enlaces exigidos por EDRDG y la indicación de
   las selecciones/adaptaciones realizadas. Revisar periódicamente la versión
   oficial y repetir este procedimiento cuando corresponda.

El archivo fuente original no se distribuye dentro del catálogo; solo se
conservan los datos derivados y sus informes de auditoría.

## Registros importados para el conjunto inicial

La importación inicial se realizó el 18 de septiembre de 2026 desde KANJIDIC2.
Los identificadores de origen son los valores `cp_value` con `cp_type="ucs"`;
en cada caso se seleccionó la primera lectura `ja_kun` del `rmgroup` y el
significado español indicado.

| ID de origen KANJIDIC2 | `literal` | Lectura `ja_kun` seleccionada | Significado `m_lang="es"` seleccionado |
| --- | --- | --- | --- |
| `65e5` | 日 | `ひ` | `día` |
| `6708` | 月 | `つき` | `luna` |
| `706b` | 火 | `ひ` | `fuego` |
| `6c34` | 水 | `みず` | `agua` |
| `6728` | 木 | `き` | `árbol` |
| `91d1` | 金 | `きん` | `oro` |
| `571f` | 土 | `つち` | `tierra` |
| `4eba` | 人 | `ひと` | `persona` |
| `5927` | 大 | `おお.きい` | `grande` |
| `5c0f` | 小 | `ちい.さい` | `pequeño` |

El archivo `src/data/kanji.initial.json` conserva esas lecturas kana sin
marcadores de okurigana. Sus valores `romaji` se declararon manualmente con
Hepburn modificado (`ookii` y `chiisai` son las formas canónicas elegidas para
las vocales largas); `acceptedEquivalents` es explícito y vacío en los diez
casos.

## Importación del catálogo ampliado

El 25 de septiembre de 2026 se procesó KANJIDIC2, versión de base de datos
`2026-268`, con SHA-256
`aef74d1c86bad7ef03441e6c0ded48f0b0da3e2637e00bcc80f6e10488811c99`.

El proceso reproducible está en `scripts/import-kanjidic2.mjs` y produjo:

- `src/data/kanji.joyo.json`: 2,136 Jōyō;
- `src/data/kanji.extended.json`: 442 registros adicionales válidos;
- `src/data/kanji.catalog.meta.json`: versión, suma y conteos;
- `docs/data/kanji-exclusions.json`: 10,530 exclusiones con carácter y motivo.

Los 2,578 registros conservan una lectura de KANJIDIC2 o una de las lecturas
standalone curadas y verificadas de JMdict. Las 73 entradas Jōyō sin glosa
`m_lang="es"` usan el suplemento explícito
`scripts/data/joyo-spanish-supplement.json`; las excepciones de significado
también están declaradas y revisadas en
`scripts/data/target-reading-overrides.json`. Ninguna traducción se genera en
tiempo de ejecución.

La política completa de currículo, orden y desbloqueo está documentada en
`docs/KANJI-CURRICULUM.md`.
# Vocabulario compuesto

El primer catálogo de palabras compuestas se conserva en
`src/data/compounds.initial.json`. Cada registro incluye el número `ent_seq` de
su entrada de JMdict y solo contiene grafías, lecturas y significados españoles
presentes en esa entrada. Se verifica de forma reproducible con:

```powershell
npm run data:verify-compounds -- <ruta-a-JMdict.gz>
```

JMdict es mantenido por EDRDG y se redistribuye bajo las condiciones indicadas
en https://www.edrdg.org/edrdg/licence.html.
