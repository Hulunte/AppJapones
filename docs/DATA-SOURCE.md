# Fuente de datos lingüísticos

## Fuente seleccionada

| Elemento | Decisión |
| --- | --- |
| Proveedor | Electronic Dictionary Research and Development Group (EDRDG) |
| Conjunto | KANJIDIC2, archivo XML de información de kanji |
| URL de descarga | [https://www.edrdg.org/kanjidic/kanjidic2.xml.gz](https://www.edrdg.org/kanjidic/kanjidic2.xml.gz) |
| Documentación y esquema | [Página de KANJIDIC2](https://www.edrdg.org/kanjidic/kanjd2index_legacy.html) y [DTD](https://www.edrdg.org/kanjidic/kanjidic2_dtdh.html) |
| Licencia | [Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es), conforme a la [declaración de licencia de EDRDG](https://www.edrdg.org/edrdg/licence.html) |
| Fecha de consulta | 18 de septiembre de 2026 |

KANJIDIC2 se adopta como la fuente única de los datos lingüísticos del MVP. El
ejemplo oficial de su XML muestra lecturas japonesas `ja_on` y `ja_kun`, además
de significados en español identificados por `m_lang="es"`.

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
un solo significado principal entre esos candidatos. El romaji exigido por el
modelo `TargetReading` se transliterará a partir de la lectura kana elegida,
con una regla de transliteración declarada durante la futura importación; no se
inferirá ni se añadirá ningún significado distinto de los proporcionados por
KANJIDIC2.

## Procedimiento de importación

1. Antes de descargar, confirmar que la licencia y la declaración de EDRDG
   siguen autorizando el uso previsto y registrar la fecha y la versión del
   archivo de origen.
2. Descargar el archivo XML oficial desde la URL indicada y conservar, fuera
   del catálogo distribuido, su versión, fecha y suma de verificación para
   trazabilidad.
3. Analizar el XML según su DTD; extraer solo `literal`, lecturas `ja_on` y
   `ja_kun`, y significados con `m_lang="es"`.
4. Excluir entradas que no tengan al menos una lectura japonesa en kana y un
   significado en español. No importar `nanori`, pinyin, coreano, inglés,
   códigos SKIP ni otros metadatos no definidos arriba.
5. Para cada kanji seleccionado, revisar los candidatos extraídos y elegir
   explícitamente una lectura kana y un único significado principal en español.
   Generar su romaji a partir de esa lectura mediante la regla declarada para
   la importación y registrar cualquier equivalente aceptado de forma explícita.
6. Validar los registros contra el esquema del proyecto antes de escribir el
   conjunto inicial: identificador estable, carácter, lectura objetivo,
   significado español, orden y prioridad válidos, sin duplicados.
7. Al distribuir datos derivados, añadir el reconocimiento de EDRDG/KANJIDIC2,
   el enlace a CC BY-SA 4.0, los enlaces exigidos por EDRDG y la indicación de
   las selecciones/adaptaciones realizadas. Revisar periódicamente la versión
   oficial y repetir este procedimiento cuando corresponda.

No se ha descargado ni incorporado contenido lingüístico al proyecto como
parte de esta decisión.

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
| `91d1` | 金 | `かね` | `oro` |
| `571f` | 土 | `つち` | `tierra` |
| `4eba` | 人 | `ひと` | `persona` |
| `5927` | 大 | `おお.きい` | `grande` |
| `5c0f` | 小 | `ちい.さい` | `pequeño` |

El archivo `src/data/kanji.initial.json` conserva esas lecturas kana sin
alterarlas. Sus valores `romaji` se declararon manualmente con Hepburn
modificado (`ookii` y `chiisai` son las formas canónicas elegidas para las
vocales largas); `acceptedEquivalents` es explícito y vacío en los diez casos.
