import React from 'react';
import { ArrowLeft, FileText, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { Language, SchoolSettings } from '../types';
import { routePaths } from '../utils/routing';

export type LegalDocMode = 'privacy' | 'terms';

interface LegalDocumentPageProps {
  lang: Language;
  mode: LegalDocMode;
  settings: SchoolSettings;
  onSwitchMode: (mode: LegalDocMode) => void;
  onBackHome: () => void;
}

interface LegalSection {
  heading: string;
  paragraphs: string[];
}

interface LegalCopy {
  backHome: string;
  privacyTab: string;
  termsTab: string;
  updatedLabel: string;
  contactLabel: string;
  addressLabel: string;
  privacyTitle: string;
  privacySubtitle: string;
  privacySections: LegalSection[];
  termsTitle: string;
  termsSubtitle: string;
  termsSections: LegalSection[];
}

function getLegalCopy(email: string, address: string): Record<Language, LegalCopy> {
  return {
    ka: {
      backHome: 'მთავარ გვერდზე დაბრუნება',
      privacyTab: 'კონფიდენციალურობის პოლიტიკა',
      termsTab: 'მომსახურების პირობები',
      updatedLabel: 'ბოლო განახლება: 2026 წელი',
      contactLabel: 'საკონტაქტო ელფოსტა',
      addressLabel: 'მისამართი',
      privacyTitle: 'კონფიდენციალურობის პოლიტიკა',
      privacySubtitle:
        'წმ. ილია მართლის სახელობის სამრევლო სკოლის (ასოციაცია „ქართული სახლი“) ვებ-პლატფორმის პერსონალური მონაცემების დაცვისა და დამუშავების წესი.',
      privacySections: [
        {
          heading: '1. მონაცემთა დამმუშავებელი',
          paragraphs: [
            `წინამდებარე ვებსაიტს მართავს წმ. ილია მართლის სახელობის სამრევლო სკოლა / ასოციაცია „ქართული სახლი“ (მისამართი: ${address}). პერსონალურ მონაცემებთან დაკავშირებულ ნებისმიერ საკითხზე შეგიძლიათ დაგვიკავშირდეთ ელფოსტაზე: ${email}.`,
          ],
        },
        {
          heading: '2. რა მონაცემებს ვაგროვებთ და რა მიზნით',
          paragraphs: [
            '• მოსწავლის რეგისტრაციის ფორმა: მოსწავლის სახელი, ასაკი, ქართული ენის ცოდნის დონე, მშობლის/მეურვის სახელი, ტელეფონი და ელფოსტა — გამოიყენება მხოლოდ სკოლაში ჩარიცხვის ორგანიზებისა და მშობლებთან კომუნიკაციისთვის (მშობლის თანხმობის საფუძველზე).',
            '• ბიბლიოთეკის წიგნის დაჯავშნა: მშობლისა და მოსწავლის სახელი, საკონტაქტო ტელეფონი/ელფოსტა და წიგნის აღების სასურველი თარიღი — გამოიყენება მხოლოდ სკოლის ბიბლიოთეკიდან წიგნის დროებით გაცემის ორგანიზებისთვის.',
            '• საკონტაქტო ფორმა და გამოკითხვები: საკონტაქტო შეტყობინებები გამოიყენება მხოლოდ თქვენს კითხვაზე პასუხის გასაცემად. სათემო გამოკითხვები იყენებს მხოლოდ ანონიმურ ბრაუზერის იდენტიფიკატორს ხმის განმეორებით მიცემის თავიდან ასაცილებლად.',
            '• მოსწავლის პორტალი: სკოლის მიერ გაცემული მომხმარებლის სახელი, ჯგუფის დასახელება და დაშიფრული პაროლის ჰეში — გამოიყენება სასწავლო მასალებთან და დავალებებთან წვდომისთვის.',
          ],
        },
        {
          heading: '3. Google-ით ავტორიზაცია და Google Drive API მონაცემების გამოყენება',
          paragraphs: [
            'ვებსაიტის ადმინისტრაციულ და საკანცელარიო განყოფილებებში გამოიყენება Google Sign-In და Google Drive API (უფლება: https://www.googleapis.com/auth/drive.file) მხოლოდ სკოლის ავტორიზებული ადმინისტრატორებისა და მასწავლებლებისთვის.',
            '• ეს წვდომა გამოიყენება მხოლოდ სკოლის შიდა კანცელარიის საქაღალდეში სამუშაო დოკუმენტების, წერილების, ინვენტარიზაციის ცხრილებისა და მოსწავლეთა სასწავლო დავალებების შესაქმნელად, სანახავად და მოსაწესრიგებლად.',
            '• აპლიკაციას აქვს წვდომა მხოლოდ იმ ფაილებსა და საქაღალდეებზე, რომლებიც შექმნილია ან არჩეულია უშუალოდ ამ აპლიკაციის მეშვეობით. სკოლის ადმინისტრატორის სხვა პირადი Google Drive ფაილები არ იკითხება და არ ინახება.',
            '• Google-ის სერვისებიდან მიღებული მონაცემების გამოყენება სრულად შეესაბამება Google API Services User Data Policy-ს (მათ შორის Limited Use მოთხოვნებს): მონაცემები არ იყიდება, არ გადაეცემა მესამე პირებს და არ გამოიყენება რეკლამირებისთვის.',
          ],
        },
        {
          heading: '4. მონაცემთა უსაფრთხოება, შენახვა და თქვენი უფლებები',
          paragraphs: [
            'მონაცემები ინახება დაცულ Firebase/Firestore ინფრასტრუქტურაში მკაცრი წვდომის წესებით. საჯარო რეგისტრაციები, წიგნის ჯავშნები და საკონტაქტო შეტყობინებები ხელმისაწვდომია მხოლოდ სკოლის ავტორიზებული ადმინისტრაციისთვის.',
            `თქვენ გაქვთ უფლება ნებისმიერ დროს მოითხოვოთ თქვენი ან თქვენი შვილის პერსონალური მონაცემების გაცნობა, გასწორება ან წაშლა ელფოსტაზე მოწერით: ${email}.`,
          ],
        },
      ],
      termsTitle: 'მომსახურების პირობები',
      termsSubtitle:
        'წმ. ილია მართლის სახელობის სამრევლო სკოლის ვებსაიტით, ონლაინ ბიბლიოთეკითა და მოსწავლის პორტალით სარგებლობის წესები.',
      termsSections: [
        {
          heading: '1. საერთო დებულებები',
          paragraphs: [
            'წინამდებარე ვებ-პლატფორმა შექმნილია ვიტორია-გასტეიზის წმ. ილია მართლის სახელობის სამრევლო სკოლის (ასოციაცია „ქართული სახლი“) საგანმანათლებლო, საინფორმაციო და საბიბლიოთეკო საქმიანობის მხარდასაჭერად. საიტით სარგებლობით თქვენ ეთანხმებით ამ პირობებს.',
          ],
        },
        {
          heading: '2. რეგისტრაცია, ბიბლიოთეკა და მოსწავლის პორტალი',
          paragraphs: [
            '• მოსწავლის ჩარიცხვის განაცხადის შევსება ხორციელდება მხოლოდ მშობლის ან კანონიერი მეურვის მიერ უტყუარი საკონტაქტო მონაცემების მითითებით.',
            '• სკოლის ბიბლიოთეკის წიგნების დაჯავშნა უფასოა სკოლის მოსწავლეებისა და თემის წევრებისთვის; მომხმარებელი ვალდებულია მოუფრთხილდეს წიგნს და დააბრუნოს შეთანხმებულ ვადაში.',
            '• მოსწავლის პორტალზე გაცემული მომხმარებლის სახელი და პაროლი განკუთვნილია მხოლოდ კონკრეტული მოსწავლის სასწავლო საქმიანობისთვის.',
          ],
        },
        {
          heading: '3. სასწავლო მასალები და შიდა სერვისები',
          paragraphs: [
            'საიტზე განთავსებული ელექტრონული სასწავლო მასალები, ფოტოალბომები, სტატიები და პრეზენტაციები განკუთვნილია მხოლოდ საგანმანათლებლო და არაკომერციული გამოყენებისთვის.',
            'სამართავი პანელი და Google Drive-თან დაკავშირებული კანცელარია განკუთვნილია მხოლოდ სკოლის მიერ უფლებამოსილი მასწავლებლებისა და ადმინისტრატორებისთვის.',
          ],
        },
        {
          heading: '4. პირობების განახლება და კონტაქტი',
          paragraphs: [
            'სკოლის ადმინისტრაცია უფლებამოსილია საჭიროებისამებრ განაახლოს წინამდებარე პირობები საიტზე ახალი ვერსიის გამოქვეყნებით.',
            `კითხვების შემთხვევაში დაგვიკავშირდით ელფოსტაზე ${email} ან მისამართზე: ${address}.`,
          ],
        },
      ],
    },
    es: {
      backHome: 'Volver al inicio',
      privacyTab: 'Política de Privacidad',
      termsTab: 'Términos de Servicio',
      updatedLabel: 'Última actualización: 2026',
      contactLabel: 'Correo de contacto',
      addressLabel: 'Dirección',
      privacyTitle: 'Política de Privacidad',
      privacySubtitle:
        'Política de protección y tratamiento de datos personales de la Escuela Parroquial San Ilia Martali (Asociación Casa Georgiana) en Vitoria-Gasteiz.',
      privacySections: [
        {
          heading: '1. Responsable del tratamiento',
          paragraphs: [
            `Este sitio web está gestionado por la Escuela Parroquial San Ilia Martali / Asociación Casa Georgiana (${address}). Para cualquier consulta sobre privacidad puede escribir a ${email}.`,
          ],
        },
        {
          heading: '2. Datos recopilados y finalidad',
          paragraphs: [
            '• Inscripción de alumnos: nombre del alumno, edad, nivel de idioma georgiano, nombre del padre/tutor, teléfono y correo electrónico, recopilados únicamente con el consentimiento del tutor para organizar las clases.',
            '• Reserva de libros de biblioteca: nombre de contacto, teléfono, correo y fecha de recogida para gestionar el préstamo escolar de libros.',
            '• Formulario de contacto y encuestas: los mensajes de contacto se usan exclusivamente para responder consultas. Las encuestas usan un identificador anónimo de dispositivo para evitar votos duplicados.',
            '• Portal del Alumno: nombre de usuario asignado por la escuela, grupo y verificador criptográfico de contraseña para acceder a tareas y materiales educativos.',
          ],
        },
        {
          heading: '3. Inicio de sesión con Google y API de Google Drive',
          paragraphs: [
            'El acceso mediante Google Sign-In y Google Drive API (alcance https://www.googleapis.com/auth/drive.file) está restringido al personal docente y administrativo autorizado de la escuela.',
            '• Se utiliza exclusivamente para crear, organizar y visualizar documentos internos escolares, registros y tareas educativas dentro de la carpeta escolar en Drive.',
            '• La aplicación únicamente accede a archivos y carpetas creados o seleccionados mediante la propia plataforma, y cumple íntegramente con la Política de Datos de Usuario de los Servicios API de Google (Limited Use): nunca vendemos ni compartimos datos con terceros.',
          ],
        },
        {
          heading: '4. Seguridad y derechos',
          paragraphs: [
            'Los datos se almacenan en Firebase/Firestore con reglas estrictas de seguridad. Puede solicitar el acceso, rectificación o eliminación de sus datos en cualquier momento escribiendo a ' + email + '.',
          ],
        },
      ],
      termsTitle: 'Términos de Servicio',
      termsSubtitle:
        'Condiciones de uso del sitio web, la biblioteca escolar y el Portal del Alumno de la Escuela San Ilia Martali.',
      termsSections: [
        {
          heading: '1. Objeto',
          paragraphs: [
            'Esta plataforma apoya las actividades educativas, culturales y bibliotecarias de la Escuela Dominical San Ilia Martali en Vitoria-Gasteiz. Al utilizar este sitio, usted acepta estos términos.',
          ],
        },
        {
          heading: '2. Uso de formularios y biblioteca',
          paragraphs: [
            'Las solicitudes de inscripción deben ser enviadas por padres o tutores legales con datos veraces. Los libros prestados por la biblioteca escolar deben cuidarse y devolverse en el plazo acordado.',
          ],
        },
        {
          heading: '3. Propiedad intelectual y acceso administrativo',
          paragraphs: [
            'Los materiales educativos publicados están destinados únicamente a fines pedagógicos y no comerciales. El panel administrativo y la integración con Google Drive son de uso exclusivo del personal autorizado.',
          ],
        },
        {
          heading: '4. Contacto',
          paragraphs: [
            `Para cualquier duda sobre estos términos, contacte con nosotros en ${email} o en ${address}.`,
          ],
        },
      ],
    },
    eu: {
      backHome: 'Itzuli hasierara',
      privacyTab: 'Pribatutasun Politika',
      termsTab: 'Zerbitzu Baldintzak',
      updatedLabel: 'Azken eguneratzea: 2026',
      contactLabel: 'Harremanetarako posta',
      addressLabel: 'Helbidea',
      privacyTitle: 'Pribatutasun Politika',
      privacySubtitle:
        'Vitoria-Gasteizko San Ilia Martali Parrokiako Eskolaren (Georgiar Etxea Elkartea) datu pertsonalen babes-politika.',
      privacySections: [
        {
          heading: '1. Datuen arduraduna',
          paragraphs: [
            `Webgune hau San Ilia Martali Parrokiako Eskolak / Georgiar Etxea Elkarteak kudeatzen du (${address}). Pribatutasunari buruzko edozein kontsultatarako idatzi helbide honetara: ${email}.`,
          ],
        },
        {
          heading: '2. Bildutako datuak eta helburua',
          paragraphs: [
            '• Ikasleen matrikula: ikaslearen izena, adina, georgieraren maila, guraso/tutorearen izena, telefonoa eta posta elektronikoa, eskolako matrikula kudeatzeko bakarrik gurasoaren baimenarekin.',
            '• Liburutegiko erreserbak: harremanetarako datuak eta jasotze-data liburuen mailegua kudeatzeko.',
            '• Harremanetarako formularioa eta inkestak: kontsultei erantzuteko eta bozketa bikoiztuak saihesteko identifikazio anonimoa.',
            '• Ikaslearen Ataria: eskolak emandako erabiltzaile-izena, taldea eta pasahitzaren egiaztatzaile zifratua ikasmaterialetara sartzeko.',
          ],
        },
        {
          heading: '3. Google saioa eta Google Drive APIa',
          paragraphs: [
            'Google Sign-In eta Google Drive API (https://www.googleapis.com/auth/drive.file) eskolako langile baimenduentzat bakarrik daude erabilgarri, eskolako barne karpeta eta zereginak kudeatzeko.',
            'Aplikazioak berak sortutako edo hautatutako fitxategietara soilik du sarbidea, eta Google API Zerbitzuen Erabiltzaileen Datuen Politika (Limited Use) zorrotz betetzen du.',
          ],
        },
        {
          heading: '4. Segurtasuna eta eskubideak',
          paragraphs: [
            `Datuak Firebase/Firestore azpiegitura seguruan gordetzen dira. Datuak kontsultatu, zuzendu edo ezabatzeko idatzi ${email} helbidera.`,
          ],
        },
      ],
      termsTitle: 'Zerbitzu Baldintzak',
      termsSubtitle:
        'San Ilia Martali Eskolako webgunea, liburutegia eta Ikaslearen Ataria erabiltzeko baldintzak.',
      termsSections: [
        {
          heading: '1. Helburua',
          paragraphs: [
            'Plataforma honek Vitoria-Gasteizko San Ilia Martali Igandeko Eskolaren hezkuntza eta kultura jarduerak babesten ditu.',
          ],
        },
        {
          heading: '2. Erabilera arauak',
          paragraphs: [
            'Izena emateko eskaerak guraso edo legezko tutoreek bidali behar dituzte datu egiazkoekin. Liburutegiko liburuak zaindu eta adostutako epean itzuli behar dira.',
          ],
        },
        {
          heading: '3. Edukiak eta administrazio sarbidea',
          paragraphs: [
            'Argitaratutako ikasmaterialak helburu pedagogiko eta ez-komertzialetarako soilik dira. Administrazio panela eta Google Drive integrazioa baimendutako langileentzat dira bakarrik.',
          ],
        },
        {
          heading: '4. Harremana',
          paragraphs: [
            `Baldintza hauei buruzko zalantzetarako jarri harremanetan ${email} edo ${address} helbideetan.`,
          ],
        },
      ],
    },
  };
}

export const LegalDocumentPage: React.FC<LegalDocumentPageProps> = ({
  lang,
  mode,
  settings,
  onSwitchMode,
  onBackHome,
}) => {
  const email = (settings.email || 'ilia.martali.skola@gmail.com').trim();
  const address = (settings.address || 'Cl. Reyes Católicos, 20, Vitoria-Gasteiz, Spain, 01013').trim();
  const copy = getLegalCopy(email, address)[lang];

  const isPrivacy = mode === 'privacy';
  const title = isPrivacy ? copy.privacyTitle : copy.termsTitle;
  const subtitle = isPrivacy ? copy.privacySubtitle : copy.termsSubtitle;
  const sections = isPrivacy ? copy.privacySections : copy.termsSections;

  return (
    <div className="bg-[#FBF9F5] min-h-screen py-10 sm:py-14">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#8B1E24] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{copy.backHome}</span>
          </button>

          <div className="inline-flex rounded-xl border border-[#E6DDD0] bg-white p-1">
            <a
              href={routePaths.privacy()}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onSwitchMode('privacy');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                isPrivacy
                  ? 'bg-[#8B1E24] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {copy.privacyTab}
            </a>
            <a
              href={routePaths.terms()}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onSwitchMode('terms');
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !isPrivacy
                  ? 'bg-[#8B1E24] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {copy.termsTab}
            </a>
          </div>
        </div>

        <article className="bg-white rounded-3xl border border-[#E6DDD0] p-6 sm:p-10 shadow-xs space-y-8">
          <header className="space-y-3 border-b border-[#EFE8DC] pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#8B1E24]">
              {isPrivacy ? <ShieldCheck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
              <span>{copy.updatedLabel}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917]">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">{subtitle}</p>
          </header>

          <div className="space-y-6">
            {sections.map((section) => (
              <section key={section.heading} className="space-y-2.5">
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1C1917]">
                  {section.heading}
                </h2>
                <div className="space-y-2 text-sm sm:text-[15px] text-[#44403C] leading-relaxed">
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <footer className="pt-6 border-t border-[#EFE8DC] grid sm:grid-cols-2 gap-4 text-xs sm:text-sm text-[#57534E]">
            <div className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#8B1E24] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1C1917]">{copy.contactLabel}</p>
                <a href={`mailto:${email}`} className="hover:text-[#8B1E24] underline underline-offset-2">
                  {email}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#8B1E24] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1C1917]">{copy.addressLabel}</p>
                <p>{address}</p>
              </div>
            </div>
          </footer>
        </article>
      </div>
    </div>
  );
};
