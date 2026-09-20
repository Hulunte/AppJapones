# Iconos temporales de la aplicación

Estos recursos usan una ilustración original de un ajolote creada específicamente para este proyecto. Son iconos provisionales para identificar la aplicación durante el desarrollo y no representan un logotipo ni una identidad de marca definitivos.

La ilustración emplea la paleta visual de la aplicación: rosa coral y rosa claro para la mascota, azul agua para el detalle acuático, crema para el fondo y carbón para los contornos. Todos los archivos derivados conservan la misma composición para que la ventana, los instaladores MSI/NSIS y los accesos directos de Windows tengan una identidad coherente.

## Archivos

- `icon-source.png`: imagen maestra original usada para generar los derivados.
- `icon.png`: icono de 512 × 512 px usado por la ventana de Tauri.
- `32x32.png`: recurso PNG para tamaños pequeños del bundle.
- `128x128.png`: recurso PNG de densidad estándar del bundle.
- `128x128@2x.png`: recurso PNG de 256 × 256 px para alta densidad.
- `icon.ico`: icono multirresolución para Windows, con imágenes de 16, 24, 32, 48, 64, 128 y 256 px.

La configuración usa únicamente rutas relativas bajo `icons/`. El campo `app.windows[].icon` apunta a `icons/icon.png`, mientras que `bundle.icon` incluye los derivados PNG y `icons/icon.ico`; así, Tauri aplica la misma ilustración a la ventana, al ejecutable, a los instaladores y a los accesos directos que estos crean.

## Origen y generación

La imagen maestra se creó con la herramienta integrada de generación de imágenes de OpenAI mediante una solicitud de ilustración plana, centrada, sin texto, marcas de terceros ni marcas de agua. Los PNG se redimensionaron desde esa única fuente y el ICO se empaquetó con las resoluciones indicadas, sin incorporar recursos externos.
