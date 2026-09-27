import { PrimaryButton } from '../components/PrimaryButton'
import './MainMenu.css'

export type SourcesScreenProps = {
  onBack: () => void
}

/** Atribución y licencias accesibles exigidas por las fuentes distribuidas. */
export function SourcesScreen({ onBack }: SourcesScreenProps) {
  return (
    <main className="sources-screen">
      <p className="main-menu__eyebrow">Información legal</p>
      <h1>Fuentes y licencias</h1>
      <p>
        Esta aplicación puede distribuirse comercialmente respetando las
        atribuciones y condiciones siguientes.
      </p>

      <section>
        <h2>Datos de kanji</h2>
        <p>
          Caracteres, lecturas y significados adaptados de KANJIDIC2, creado por
          Electronic Dictionary Research and Development Group (EDRDG). Versión
          de datos 2026-266. Se seleccionaron lecturas, se transliteraron a romaji
          y se organizaron los registros para este currículo.
        </p>
        <ul>
          <li><a href="https://www.edrdg.org/kanjidic/kanjd2index_legacy.html" target="_blank" rel="noreferrer">Proyecto KANJIDIC2</a></li>
          <li><a href="https://www.edrdg.org/edrdg/licence.html" target="_blank" rel="noreferrer">Condiciones de EDRDG</a></li>
          <li><a href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noreferrer">Licencia CC BY-SA 4.0</a></li>
        </ul>
      </section>

      <section>
        <h2>Palabras y kanji compuestos</h2>
        <p>
          Las grafías, lecturas contextuales y traducciones de palabras se
          adaptan de JMdict, también mantenido por EDRDG. Cada registro conserva
          su identificador de entrada para poder auditarlo.
        </p>
        <a href="https://www.edrdg.org/jmdict/j_jmdict.html" target="_blank" rel="noreferrer">
          Consultar el proyecto JMdict
        </a>
      </section>

      <section>
        <h2>Lista Jōyō</h2>
        <p>
          El conjunto básico sigue los 2,136 caracteres de la lista oficial de
          la Agencia de Asuntos Culturales de Japón.
        </p>
        <a href="https://www.bunka.go.jp/kokugo_nihongo/sisaku/joho/joho/kijun/naikaku/pdf/joyokanjihyo_20101130.pdf" target="_blank" rel="noreferrer">
          Consultar la lista oficial
        </a>
      </section>

      <section>
        <h2>Software libre utilizado</h2>
        <p>
          React, Vite, WanaKana y fast-xml-parser se usan bajo licencia MIT.
          Tauri se distribuye bajo Apache-2.0 o MIT. Las licencias permiten uso
          comercial conservando sus avisos correspondientes.
        </p>
      </section>

      <p className="sources-screen__notice">
        La licencia CC BY-SA se aplica a los datos derivados de KANJIDIC2; no
        exige que el código completo de la aplicación sea de código abierto.
      </p>

      <PrimaryButton onClick={onBack}>Volver al inicio</PrimaryButton>
    </main>
  )
}
