# Sistema visual de la aplicación

## Dirección visual

El sistema toma del ajolote una combinación amable de rosa coral, rosa claro y azul agua. El crema evita un fondo blanco duro y el carbón mantiene la lectura nítida. La mascota será un recurso de acompañamiento, no un logotipo ni una identidad de marca definitiva.

La interfaz es mobile-first, clara y serena: una acción primaria por pantalla, superficies con bordes suaves y elevación discreta. Este documento define el sistema; su aplicación integral a componentes y layouts corresponde a las tareas posteriores de la Fase 13.

## Paleta y roles

Los valores canónicos están en `src/ui/styles/tokens.css`. Los componentes deben consumir los nombres semánticos, no los tonos base.

| Rol | Token | Valor claro | Uso |
| --- | --- | --- | --- |
| Fondo crema | `--color-bg` | `#fff8e8` | Fondo general |
| Superficie | `--color-surface` | `#fffdf8` | Tarjetas y paneles |
| Coral primario | `--color-primary` | `#b83f5f` | Acción principal y énfasis |
| Texto sobre primario | `--color-primary-text` | `#ffffff` | Etiquetas de botones coral |
| Azul agua | `--color-accent` | `#167078` | Enlaces, indicadores y apoyo |
| Rosa claro | `--color-pink-50` | `#fff0f3` | Fondos decorativos, nunca texto |
| Texto carbón | `--color-text` | `#29252a` | Texto y kanji |
| Texto secundario | `--color-text-muted` | `#625b63` | Ayudas y metadatos |
| Éxito | `--color-success` | `#26734d` | Resultado correcto con icono/texto |
| Error | `--color-error` | `#ad283f` | Error con icono/texto y `role="alert"` |

`--color-accent-soft`, `--color-border`, `--color-focus` y los colores de controles deshabilitados completan los estados. El rosa claro y el azul agua claro son exclusivamente fondos decorativos: no deben transportar por sí solos información ni usarse para texto normal.

## Contraste y modo claro

El MVP usa únicamente modo claro y declara `color-scheme: light`; no debe inferirse un tema oscuro incompleto desde la preferencia del sistema. Las combinaciones verificadas para texto normal son:

| Combinación | Contraste | Resultado WCAG 2.1 AA |
| --- | ---: | --- |
| Carbón `#29252a` sobre crema `#fff8e8` | 14.25:1 | Cumple |
| Carbón `#29252a` sobre superficie `#fffdf8` | 14.84:1 | Cumple |
| Texto secundario `#625b63` sobre crema `#fff8e8` | 6.21:1 | Cumple |
| Blanco sobre coral `#b83f5f` | 5.36:1 | Cumple |
| Azul agua `#167078` sobre crema `#fff8e8` | 5.48:1 | Cumple |
| Éxito `#26734d` sobre superficie `#fffdf8` | 5.67:1 | Cumple |
| Error `#ad283f` sobre superficie `#fffdf8` | 6.55:1 | Cumple |

Todo texto normal debe conservar una relación mínima de 4.5:1 con su fondo. Los estados no dependen solo del color: llevan texto explícito y, cuando proceda, icono o estado accesible. `prefers-contrast: more` oscurece los colores funcionales, refuerza bordes y amplía el anillo de foco.

## Tipografía

La pila principal es `system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. Para contenido japonés se usa `"Yu Gothic UI", "Hiragino Sans", "Noto Sans CJK JP", Meiryo, sans-serif`. Todas son fuentes instaladas localmente o sustitutos del sistema; no se descargan fuentes externas, preservando el funcionamiento offline.

La escala usa 14, 16, 20 y 28 px equivalentes mediante `--font-size-sm` a `--font-size-xl`. El kanji principal usa `--font-size-kanji` fluido. El texto corrido usa interlineado 1.5 y los títulos 1.2. Los pesos disponibles son 400, 600 y 700.

## Espaciado, radios y sombras

La escala cerrada es de 4, 8, 12, 16, 24 y 32 px: `--space-1`, `--space-2`, `--space-3`, `--space-4`, `--space-6` y `--space-8`. No se deben introducir valores intermedios sin documentar una necesidad real.

Los radios son 6 px para controles compactos, 12 px para controles y tarjetas, 20 px para superficies destacadas y `--radius-pill` para indicadores. `--shadow-sm` separa controles o tarjetas y `--shadow-md` se reserva para paneles elevados; un borde visible debe sustituir la sombra cuando se solicite más contraste.

## Controles y foco

- El control interactivo estándar mide al menos `--control-height-md` (44 px); el tamaño grande es 52 px y el compacto de 40 px se limita a acciones secundarias que mantengan un área táctil total de 44 × 44 px.
- Los controles usan 16 px de relleno horizontal y texto de 16 px como mínimo en campos para evitar zoom involuntario en móviles.
- `:focus-visible` utiliza `--focus-ring`: un anillo de 3 px en azul agua oscuro, separado 3 px del control. No se elimina el `outline` sin ofrecer este reemplazo visible.
- Hover puede oscurecer el fondo, pero no cambia dimensiones. Active puede reducir la elevación. Disabled usa `--color-disabled-bg` y `--color-disabled-text`, mantiene texto legible y no depende solo de opacidad.
- Error y éxito incluyen una etiqueta textual. El foco no se comunica solo mediante cambio de color.

Ejemplo de implementación:

```css
.primary-button {
  min-height: var(--control-height-md);
  padding-inline: var(--control-padding-inline);
  color: var(--color-primary-text);
  background: var(--color-primary);
  border-radius: var(--radius-md);
}

.primary-button:focus-visible {
  outline: 0;
  box-shadow: var(--focus-ring);
}
```

## Uso en las pantallas existentes

- `OnboardingScreen`: fondo `--color-bg`, contenido carbón y botón “Comenzar” coral; los párrafos secundarios usan `--color-text-muted`.
- `FirstExposureScreen`: kanji con `--font-family-japanese`, `--font-size-kanji` y `--color-text`; kana/romaji en una superficie rosa claro y acción “Continuar” primaria.
- `KanaExerciseScreen` y `NoKanaExerciseScreen`: campo de romaji sobre `--color-surface`, borde `--color-border`, foco `--focus-ring` y botón “Responder” primario. La ayuda kana puede usar el acento azul agua.
- `CorrectAnswerResult`: `--color-success` acompaña el texto “Respuesta correcta”; el significado permanece en carbón para máxima legibilidad.
- `IncorrectAnswerResult`: `--color-error` acompaña “Respuesta incorrecta” y el próximo repaso se presenta como texto secundario; nunca se identifica el error solo por rosa/rojo.
- `ProgressScreen`: cada contador se agrupa en una superficie con `--radius-md`, `--shadow-sm` y espaciado de 16 o 24 px; repasos pendientes usan el acento con etiqueta textual.
- `StudyCompleteScreen` y errores de flujo: superficie calmada, mensaje en carbón y acción clara. Los errores usan `--color-error`, `role="alert"` y botones con foco visible.

## Inventario de tokens

`tokens.css` define la paleta base, todos los colores semánticos obligatorios (`--color-bg`, `--color-surface`, `--color-primary`, `--color-accent`, `--color-text`, `--color-success`, `--color-error`), tipografías, tamaños y pesos, alturas de línea, los seis espacios, radios, sombras, alturas y relleno de controles, y las medidas del foco.

## Layout responsive y movimiento

`src/ui/styles/layout.css` aplica el modelo de caja global, evita que texto, imágenes, SVG y controles ensanchen el viewport y centraliza los contenedores principales. En escritorio el contenido tiene un ancho máximo de `--content-max-width` (960 px); el relleno lateral es de 16 px en móvil y 24 px desde 768 px.

Los botones principales mantienen un área mínima de 44 × 44 px. En pantallas de hasta 480 px, la cabecera puede envolver sus acciones, los detalles de estudio pasan a una columna y la navegación inferior conserva enlaces táctiles de al menos 44 × 44 px. La navegación usa el área segura inferior del dispositivo y permanece visible mediante su posición `sticky`.

Con `prefers-reduced-motion: reduce`, las animaciones y transiciones se reducen a una única actualización prácticamente instantánea y se desactiva el desplazamiento suave. Los estados de carga, éxito, error y página actual siguen expresándose mediante texto, atributos accesibles y marcadores estáticos; ninguna animación es necesaria para interpretarlos.

### Tamaños de revisión manual

| Viewport | Navegador | Comprobaciones requeridas |
| --- | --- | --- |
| 375 × 667 px | Chrome o Edge | Ausencia de desplazamiento horizontal; navegación inferior accesible; botones principales de al menos 44 × 44 px; contenido y textos contenidos. |
| 1280 × 800 px | Chrome o Edge | Contenido centrado con máximo de 960 px; navegación y acciones accesibles; distribución de escritorio estable. |

## Revisión visual y de accesibilidad de la Fase 13

### Sesión del 19 de septiembre de 2026

| Dato | Valor |
| --- | --- |
| Fecha | 19 de septiembre de 2026 |
| Commit revisado | `0313c56` |
| Node / npm | Node `v24.16.0` / npm `11.13.0` |
| Navegador | No disponible en la sesión; la aplicación inició con Vite en `http://127.0.0.1:4173/`, pero la conexión no expuso navegador integrado, Chrome ni Edge |
| Viewport móvil | 375 × 667 px — `BLOCKED`, no observado manualmente |
| Viewport escritorio | 1280 × 800 px — `BLOCKED`, no observado manualmente |
| Resultado global | `NO COMPLETADA` |

No se incluyen capturas porque ningún navegador estuvo disponible. Para no atribuir resultados no observados, la checklist manual de cada pantalla queda explícitamente bloqueada:

| Pantalla | 375 × 667 | 1280 × 800 | Foco visible | Contraste | Nombres accesibles | Teclado | Resultado |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Onboarding | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Primera exposición | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Ejercicio con kana | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Ejercicio sin kana | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Resultado correcto | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Resultado incorrecto | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Sesión completa | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |
| Progreso | No revisado | No revisado | No revisado | No revisado | No revisado | No revisado | `BLOCKED` |

### Validaciones automatizadas

| Validación | Resultado observado | Estado |
| --- | --- | --- |
| `npm test` | 48 archivos y 355 pruebas aprobadas | `PASS` |
| `npx vitest run src/ui/accessibility/accessibility.test.tsx` | 12 pruebas de `axe-core` y accesibilidad aprobadas | `PASS` |
| `npm run build` | Falló con `TS2307` en cuatro pruebas que importan `node:fs` | `FAIL` |
| `git diff --check` | Sin errores de espacios; Git solo notificó la conversión futura de LF a CRLF | `PASS` |

La suite de `axe-core` cubre onboarding, primera exposición, ejercicios con y sin kana, resultados correcto e incorrecto, sesión completa, progreso y entrada romaji. No encontró violaciones de impacto grave o crítico. La regla `color-contrast` está desactivada en esa suite porque jsdom no implementa el canvas necesario; por ello el contraste requiere la comprobación manual pendiente. La suite también comprueba nombres/etiquetas, orden de tabulación, activación por teclado, regiones de estado y alerta, y la existencia de estilos `:focus-visible`, pero estas comprobaciones automatizadas no sustituyen la inspección visual manual solicitada.

### Defectos y bloqueos pendientes

1. `npm run build` no compila: TypeScript informa `TS2307: Cannot find module 'node:fs' or its corresponding type declarations` en `src/ui/accessibility/accessibility.test.tsx`, `src/ui/components/PrimaryButton.test.tsx`, `src/ui/screens/OnboardingScreen.test.tsx` y `src/ui/screens/ProgressScreen.test.tsx`.
2. La revisión manual obligatoria en 375 × 667 y 1280 × 800 no pudo ejecutarse porque no hubo Chrome, Edge ni navegador integrado disponible en la sesión.
3. En consecuencia, siguen sin validación manual el foco visible, el contraste, los nombres accesibles y la navegación completa por teclado. No se detectó un defecto visual concreto porque las pantallas no pudieron observarse.

La tarea permanece sin marcar: existe un fallo de build y no se completaron las comprobaciones manuales obligatorias, por lo que no puede afirmarse que la Fase 13 esté libre de regresiones funcionales o accesibles.
