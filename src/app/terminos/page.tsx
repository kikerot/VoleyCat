import type { Metadata } from "next";
import { LegalShell } from "@/components/legal/legal-shell";

export const metadata: Metadata = {
  title: "Términos y condiciones · VoleyCat",
  description:
    "Condiciones de uso de VoleyCat: cuentas, gestión del club, partidos, estadísticas y pista rápida.",
};

const UPDATED = "14 de diciembre de 2026";

export default function TermsPage() {
  return (
    <LegalShell title="Términos y condiciones" updated={UPDATED}>
      <h2>1. Qué es VoleyCat</h2>
      <p>
        VoleyCat es una aplicación para que clubes y equipos de voleibol gestionen sus cuentas,
        plantillas, partidos y estadísticas. Incluye una pista de anotación en directo y una pista
        rápida pública que funciona sin cuenta.
      </p>
      <p>
        Al registrarte o utilizar la aplicación aceptas estas condiciones. Si no estás de acuerdo,
        no debes crear una cuenta ni usar el servicio.
      </p>

      <h2>2. Cuentas y acceso</h2>
      <ul>
        <li>
          El registro está abierto, pero las cuentas nuevas quedan <strong>pendientes de
          aprobación</strong> por el superadministrador del club.
        </li>
        <li>
          Debes proporcionar un nombre de usuario y un correo válidos, y mantenerlos actualizados.
        </li>
        <li>
          Eres responsable de custodiar tu contraseña y de la actividad realizada con tu cuenta.
          Puedes cambiarla desde «Mi cuenta» en la cabecera.
        </li>
        <li>
          Cada cuenta administra su propio club y sus equipos. No debes acceder a cuentas o datos
          de otras personas.
        </li>
        <li>
          El superadministrador puede rechazar, suspender o retirar el acceso a una cuenta por
          motivos de seguridad, uso indebido o falta de legitimación para tratar los datos.
        </li>
      </ul>

      <h2>3. Uso permitido</h2>
      <p>La aplicación debe utilizarse para la gestión deportiva del club. No está permitido:</p>
      <ul>
        <li>Intentar acceder a cuentas, servidores o datos sin autorización.</li>
        <li>Introducir datos de terceros sin su consentimiento o sin la autorización de sus tutores.</li>
        <li>Usar la aplicación para fines ilícitos, fraudulentos o que perjudiquen a otras personas.</li>
        <li>Extraer, copiar o automatizar el servicio de forma abusiva o que comprometa su seguridad.</li>
        <li>Subir contenido ofensivo, malicioso o que vulnere derechos de propiedad intelectual.</li>
      </ul>

      <h2>4. Datos de jugadoras y menores</h2>
      <p>
        La persona que registra jugadoras y datos de partidos debe estar autorizada por el club y,
        cuando las jugadoras sean menores, contar con la autorización de sus padres, madres o
        tutores legales. Solo deben introducirse los datos deportivos necesarios: nombre, dorsal,
        posición y estadísticas de juego. No deben registrarse datos de salud ni información
        sensible.
      </p>

      <h2>5. Partidos, actas y estadísticas</h2>
      <p>
        VoleyCat es una herramienta de apoyo al banquillo. El marcador, los cambios y las
        estadísticas se calculan a partir de las acciones que registra el usuario. En caso de
        discrepancia, prevalece el acta oficial de la mesa o de la federación. La aplicación no
        sustituye las decisiones arbitrales ni la documentación oficial del partido.
      </p>

      <h2>6. Pista rápida y exportación a Excel</h2>
      <p>
        La pista rápida permite probar la aplicación sin cuenta. El partido se guarda únicamente en
        el navegador y no se envía a la base de datos. Puedes exportarlo a Excel y, después,
        importarlo en una cuenta para incorporarlo a su historial. Eres responsable del contenido
        de los archivos que exportes o importes.
      </p>

      <h2>7. Propiedad intelectual</h2>
      <p>
        El software, el diseño, la marca VoleyCat y los elementos gráficos de la aplicación
        pertenecen a sus titulares. Los datos del club, las jugadoras y los partidos siguen siendo
        del club o de las personas que los aportan; solo se almacenan para prestar el servicio.
      </p>

      <h2>8. Disponibilidad y responsabilidad</h2>
      <p>
        El servicio se ofrece con la diligencia razonable y puede interrumpirse por mantenimiento,
        actualizaciones o causas ajenas. La aplicación está diseñada para funcionar sin conexión en
        la tablet, pero la sincronización requiere red.
      </p>
      <p>
        En la medida permitida por la ley, no se responde de pérdidas derivadas de un uso incorrecto
        de la aplicación, de la pérdida de archivos no exportados o de decisiones deportivas
        basadas en los datos. Nada en estas condiciones limita los derechos que la ley reconoce a
        las personas consumidoras.
      </p>

      <h2>9. Baja y eliminación</h2>
      <p>
        Puedes solicitar la baja o la eliminación de tu cuenta escribiendo a{" "}
        <a href="mailto:admin@vaoontinyent.es">admin@vaoontinyent.es</a>. El club podrá conservar
        la información estrictamente necesaria para obligaciones legales o de seguridad. La
        eliminación de los datos del navegador (pista rápida y copia local) se realiza desde el
        propio navegador.
      </p>

      <h2>10. Cambios y legislación aplicable</h2>
      <p>
        Estas condiciones pueden actualizarse; la versión vigente será la publicada en esta página.
        Se rigen por la legislación española. Para cualquier controversia se estará a lo que
        establezca la normativa aplicable y, en su caso, a los juzgados y tribunales competentes.
      </p>
      <p>
        Para cuestiones sobre estas condiciones o sobre privacidad, escribe a{" "}
        <a href="mailto:admin@vaoontinyent.es">admin@vaoontinyent.es</a>.
      </p>

      <p className="legal-note">
        Documento informativo adaptado al uso de VoleyCat por un club deportivo. Para una
        implantación formal pueden añadirse los datos registrales del club y revisarse con
        asesoría legal.
      </p>
    </LegalShell>
  );
}
