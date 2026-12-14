import type { Metadata } from "next";
import { LegalShell } from "@/components/legal/legal-shell";

export const metadata: Metadata = {
  title: "Política de privacidad · VoleyCat",
  description:
    "Información sobre los datos que gestiona VoleyCat: cuentas, club, equipos, jugadoras, partidos y estadísticas.",
};

const UPDATED = "14 de diciembre de 2026";

export default function PrivacyPage() {
  return (
    <LegalShell title="Política de privacidad" updated={UPDATED}>
      <h2>1. Aviso sobre el uso de los datos</h2>
      <p>
        VoleyCat es una herramienta de gestión deportiva. En este momento{" "}
        <strong>no se ha designado un responsable del tratamiento específico</strong> para los
        datos que se registran en la aplicación.
      </p>
      <p>
        Los datos se almacenan y utilizan únicamente para que la aplicación funcione: gestionar la
        cuenta, el club, las plantillas, los partidos y las estadísticas.{" "}
        <strong>No se utilizan para ninguna otra finalidad</strong>, no se venden, no se ceden a
        terceros, no se usan para publicidad ni para elaborar perfiles.
      </p>
      <p className="legal-note">
        Aviso: los datos introducidos en VoleyCat no se reutilizan para nada distinto de la
        gestión deportiva del equipo.
      </p>

      <h2>2. Qué datos tratamos</h2>
      <ul>
        <li>
          <strong>Cuenta:</strong> nombre de usuario, correo electrónico, contraseña cifrada
          (hash scrypt), rol, estado del alta y fechas de alta y revisión.
        </li>
        <li>
          <strong>Club:</strong> nombre, localidad, sede y, opcionalmente, el logo que sube la
          persona administradora.
        </li>
        <li>
          <strong>Equipos:</strong> nombre, categoría, temporada y cuerpo técnico (entrenadora y
          asistente).
        </li>
        <li>
          <strong>Jugadoras:</strong> nombre, dorsal, posición, condición de líbero y estado
          activo o de baja en la plantilla.
        </li>
        <li>
          <strong>Partidos y estadísticas:</strong> rival, fecha, local o visitante, reglamento,
          convocatoria, sextetos, rotaciones, cambios, puntos, saques, tiempos y estadísticas
          derivadas.
        </li>
        <li>
          <strong>Datos técnicos:</strong> cookie de sesión, dirección IP y registros de acceso o
          error de los proveedores de alojamiento y base de datos, para mantener la seguridad y el
          funcionamiento del servicio.
        </li>
        <li>
          <strong>Pista rápida:</strong> el rival, la plantilla y el partido de prueba se guardan
          solo en el almacenamiento local del navegador. No se envían a la base de datos de la
          cuenta. El Excel se genera y se guarda en el dispositivo.
        </li>
      </ul>

      <h2>3. Menores de edad</h2>
      <p>
        La aplicación está pensada para clubes y equipos deportivos, por lo que es habitual tratar
        datos deportivos de menores (por ejemplo, nombre, dorsal y estadísticas de juego). El club
        y la persona que registra los datos deben contar con la <strong>autorización de los padres,
        madres o tutores legales</strong> y limitarse a los datos necesarios para la actividad
        deportiva. No se solicitan datos de salud ni otras categorías especiales de datos.
      </p>

      <h2>4. Para qué y con qué base legal</h2>
      <ul>
        <li>
          Gestionar el alta, el acceso y la administración de las cuentas del club.
        </li>
        <li>
          Registrar equipos, jugadoras, partidos y estadísticas para el seguimiento deportivo.
        </li>
        <li>
          Mantener la seguridad del servicio, prevenir accesos no autorizados y resolver
          incidencias.
        </li>
      </ul>
      <p>
        La base legal es la ejecución de la relación deportiva y del servicio solicitado, el
        consentimiento del club y de los tutores legales cuando corresponda, y el interés legítimo
        en la seguridad del sistema. <strong>No se utilizan los datos para publicidad ni se venden
        a terceros.</strong>
      </p>

      <h2>5. Cuánto tiempo se conservan</h2>
      <p>
        Los datos de la cuenta y del club se conservan mientras la cuenta esté activa. Si se
        solicita la baja, se eliminarán o anonimizarán, salvo obligación legal o necesidades de
        seguridad. Las copias de seguridad y los registros técnicos se conservan durante los plazos
        limitados que apliquen los proveedores. Los datos de la pista rápida permanecen en el
        navegador hasta que se borren desde el propio navegador.
      </p>

      <h2>6. Quién puede acceder</h2>
      <p>
        Solo acceden a los datos el superadministrador del club y las personas con cuenta aprobada,
        cada una a su propio club y equipos. Como proveedores tecnológicos intervienen:
      </p>
      <ul>
        <li>
          <strong>Vercel</strong>, alojamiento de la aplicación y ejecución del servidor.
        </li>
        <li>
          <strong>Supabase</strong>, base de datos PostgreSQL alojada en la Unión Europea
          (región eu-west-3).
        </li>
      </ul>
      <p>
        Estos proveedores pueden tratar datos fuera del Espacio Económico Europeo con las garantías
        previstas en sus contratos y en el RGPD. No se ceden datos a terceros salvo obligación
        legal.
      </p>

      <h2>7. Cookies y almacenamiento local</h2>
      <p>
        La aplicación usa una cookie técnica de sesión llamada <strong>voleycat_session</strong>,
        HttpOnly, SameSite Lax y Secure en producción. Sirve para mantener la sesión iniciada y,
        si se marca «recordar», dura hasta 7 días. No se usan cookies publicitarias, de perfilado
        ni de analítica de terceros.
      </p>
      <p>
        También se usa el almacenamiento local del navegador para conservar los datos del club en
        el dispositivo, el partido en curso y la pista rápida, y para permitir el funcionamiento
        sin conexión.
      </p>

      <h2>8. Tus derechos</h2>
      <p>
        Puedes solicitar el acceso, la rectificación, la supresión, la oposición, la limitación o
        la portabilidad de tus datos dirigiéndote a la persona que administra tu cuenta o al club
        que te dio acceso a la aplicación. Si no se atiende tu solicitud, puedes reclamar ante la
        Agencia Española de Protección de Datos
        (<a href="https://www.aepd.es" target="_blank" rel="noreferrer">www.aepd.es</a>).
      </p>

      <h2>9. Seguridad</h2>
      <p>
        Las contraseñas se almacenan con hash scrypt y la sesión viaja en una cookie HttpOnly. El
        acceso a la base de datos está restringido y la comunicación se realiza mediante HTTPS. No
        obstante, ningún sistema es completamente infalible; si se detectara un incidente de
        seguridad, se actuará para contenerlo y se informará cuando corresponda.
      </p>

      <h2>10. Cambios en esta política</h2>
      <p>
        Esta política puede actualizarse para reflejar cambios en la aplicación o en la normativa.
        La versión vigente será siempre la publicada en esta página, con su fecha de actualización.
      </p>

      <p className="legal-note">
        Documento informativo adaptado al uso de VoleyCat por un club deportivo. Para una
        implantación formal pueden añadirse los datos registrales del club y revisarse con
        asesoría legal.
      </p>
    </LegalShell>
  );
}
