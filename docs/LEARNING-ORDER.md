# Política de prioridad y orden de aprendizaje

## Propósito

Esta política determina el orden determinista en el que se presentan los kanji nuevos. Usa exclusivamente los campos existentes `priority`, `learningOrder` e `id` del modelo `Kanji`; no añade campos al modelo.

## Escala y asignación de valores

- `priority` es un entero manual entre `0` y `100`, ambos incluidos.
- Un valor mayor de `priority` se estudia antes que un valor menor.
- La prioridad no se calcula automáticamente, ni a partir de frecuencia, dificultad, rendimiento del usuario u otra heurística.
- El MVP no tiene una escala de dificultad separada: `priority` expresa únicamente la precedencia manual de estudio.
- `learningOrder` es un entero positivo único, asignado por el conjunto de datos. Se usa para establecer el orden entre kanji con la misma prioridad.

## Fuente de los valores

Los valores de `priority` y `learningOrder` proceden del archivo de datos validado del proyecto, `src/data/kanji.initial.json`. Solo los registros que hayan superado la validación de datos pueden utilizarse para construir el orden de aprendizaje.

La asignación manual de `priority` y la asignación única de `learningOrder` se realizan en ese conjunto de datos; la aplicación no las modifica ni las completa durante la ejecución.

## Algoritmo de ordenación

Para los kanji nuevos, ordenar los registros aplicando estos criterios, en este orden:

1. `priority` descendente.
2. `learningOrder` ascendente.
3. `id` ascendente como desempate final.

En forma de comparador:

```text
comparar(a, b):
  si a.priority != b.priority:
    devolver b.priority - a.priority
  si a.learningOrder != b.learningOrder:
    devolver a.learningOrder - b.learningOrder
  devolver compararLexicograficamente(a.id, b.id)
```

El tercer criterio conserva un resultado determinista incluso si se recibe una colección no válida con el mismo `learningOrder`; la validación del conjunto de datos debe rechazar esa duplicidad.

## Ejemplo reproducible

Con esta colección de entrada:

```json
[
  { "id": "ichi", "priority": 80, "learningOrder": 2 },
  { "id": "ni", "priority": 100, "learningOrder": 3 },
  { "id": "san", "priority": 80, "learningOrder": 1 },
  { "id": "shi", "priority": 80, "learningOrder": 4 }
]
```

El algoritmo devuelve los identificadores en este orden:

```text
ni, san, ichi, shi
```

`ni` aparece primero por su prioridad `100`. Entre los restantes, todos con prioridad `80`, se aplica `learningOrder` ascendente: `1`, `2` y `4`.

## Vueltas de práctica continua

Cuando comienza una sesión, el motor crea una vuelta que contiene cada kanji
disponible exactamente una vez. Al terminarla crea otra vuelta completa; por
ello, una sesión no puede quedar atrapada repitiendo solo los primeros elementos
del catálogo.

El orden de cada vuelta se obtiene mediante muestreo ponderado sin reemplazo.
Para un progreso con fechas válidas se calcula:

```text
ratio = max(0, now - lastReviewedAt) / max(1, nextReviewAt - lastReviewedAt)
weight = 1 + min(3, ratio)
```

Si falta alguna fecha o el intervalo no es positivo, el peso es `1`. Un peso
mayor aumenta la posibilidad de aparecer antes, pero todos los kanji mantienen
una probabilidad positiva. Esta heurística ayuda a adelantar elementos menos
recientes; no es una predicción científica del olvido.

La mezcla utiliza un `RandomSource` inyectable. En producción se crea una
semilla local con `crypto.getRandomValues`; las pruebas usan una semilla fija.
No se utiliza `Math.random()`: la misma semilla, catálogo y progreso generan la
misma vuelta, mientras que semillas distintas pueden producir órdenes distintos.
