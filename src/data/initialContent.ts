import {
  BlogPost,
  Book,
  ElectronicMaterial,
  GalleryItem,
  Partner,
  Poll,
  PublicDocument,
  SchoolEvent,
} from '../types';

export const IMAGES = {
  heroClassroom: '/src/assets/images/hero_georgian_school_1795030902285.jpg',
  culturalWorkshop: '/src/assets/images/event_georgian_culture_1795030905142.jpg',
  libraryShowcase: '/src/assets/images/library_books_showcase_1795030902503.jpg',
  vitoriaFestival: '/src/assets/images/gallery_vitoria_community_1795030903725.jpg',
  schoolCrest: '/assets/aistudio/________________0204dd90.svg',
} as const;

export const INITIAL_BOOKS: Book[] = [
  {
    id: 'book-deda-ena',
    titleKa: 'დედა ენა — იაკობ გოგებაშვილი',
    titleEs: 'Deda Ena — Iakob Gogebashvili',
    titleEu: 'Deda Ena — Iakob Gogebashvili',
    author: 'იაკობ გოგებაშვილი',
    ageGroup: '5–8 წელი',
    category: 'სახელმძღვანელო',
    descriptionKa: 'ქართული ანბანისა და საწყისი კითხვის კლასიკური ილუსტრირებული სახელმძღვანელო საკვირაო სკოლის მოსწავლეებისთვის.',
    descriptionEs: 'Manual clásico ilustrado del alfabeto georgiano y primeras lecturas para niños.',
    descriptionEu: 'Georgierazko alfabetoa eta lehen irakurketak ikasteko liburu klasiko ilustratua.',
    imageUrl: IMAGES.libraryShowcase,
    totalCopies: 6,
    availableCopies: 5,
    status: 'available',
    isPublished: true,
  },
  {
    id: 'book-vepkhistkaosani-kids',
    titleKa: 'ვეფხისტყაოსანი ბავშვებისთვის',
    titleEs: 'El Caballero en la Piel de Tigre (Edición Infantil)',
    titleEu: 'Tigrelarrudun Zalduna (Haurrentzako Edizioa)',
    author: 'შოთა რუსთაველი (ადაპტირებული)',
    ageGroup: '8–14 წელი',
    category: 'კლასიკური ლიტერატურა',
    descriptionKa: 'შოთა რუსთაველის უკვდავი პოემის ადაპტირებული და ფერადი ილუსტრაციებით გამდიდრებული გამოცემა მოზარდებისთვის.',
    descriptionEs: 'Adaptación ilustrada del poema épico clásico de Shota Rustaveli para jóvenes lectores.',
    descriptionEu: 'Shota Rustaveliren poema epiko klasikoaren haurrentzako egokitzapen ilustratua.',
    imageUrl: IMAGES.culturalWorkshop,
    totalCopies: 3,
    availableCopies: 2,
    status: 'available',
    isPublished: true,
  },
  {
    id: 'book-georgian-folk-tales',
    titleKa: 'ქართული ხალხური ზღაპრები',
    titleEs: 'Cuentos Populares Georgianos',
    titleEu: 'Georgiar Herri Ipuinak',
    author: 'სახალხო გამოცემა',
    ageGroup: '5–11 წელი',
    category: 'ზღაპრები',
    descriptionKa: 'ნაცარქექია, კომბლე, წიქარა და სხვა საყვარელი ქართული ხალხური ზღაპრები მშობლებთან ერთად საკითხავად.',
    descriptionEs: 'Recopilación de cuentos tradicionales georgianos ilustrados para leer en familia.',
    descriptionEu: 'Familian irakurtzeko georgiar ipuin tradizional ilustratuen bilduma.',
    imageUrl: IMAGES.libraryShowcase,
    totalCopies: 4,
    availableCopies: 4,
    status: 'available',
    isPublished: true,
  },
  {
    id: 'book-ilia-stories',
    titleKa: 'ილია ჭავჭავაძე — რჩეული მოთხრობები',
    titleEs: 'Ilia Chavchavadze — Relatos Escogidos',
    titleEu: 'Ilia Chavchavadze — Kontakizun Hautatuak',
    author: 'ილია ჭავჭავაძე',
    ageGroup: '10–16 წელი',
    category: 'ლიტერატურა',
    descriptionKa: 'სკოლის მფარველის, წმინდა ილია მართლის მოთხრობები და პუბლიცისტური წერილები უფროსი ასაკის მოსწავლეთათვის.',
    descriptionEs: 'Selección de relatos de San Ilia Martali para estudiantes juveniles.',
    descriptionEu: 'Ilia Martaliren kontakizun hautatuak ikasle gazteentzat.',
    imageUrl: IMAGES.heroClassroom,
    totalCopies: 3,
    availableCopies: 3,
    status: 'available',
    isPublished: true,
  },
  {
    id: 'book-history-atlas',
    titleKa: 'საქართველოს ილუსტრირებული ისტორია',
    titleEs: 'Historia Ilustrada de Georgia',
    titleEu: 'Georgiako Historia Ilustratua',
    author: 'საბავშვო აკადემია',
    ageGroup: '8–15 წელი',
    category: 'ისტორია და გეოგრაფია',
    descriptionKa: 'მოგზაურობა საქართველოს ისტორიასა და კუთხეებში — უძველესი კოლხეთიდან და ქართლიდან დღემდე.',
    descriptionEs: 'Un viaje visual por la historia y las regiones de Georgia desde la antigüedad hasta hoy.',
    descriptionEu: 'Georgiako historian eta eskualdeetan zehar egindako bidaia bisuala.',
    imageUrl: IMAGES.heroClassroom,
    totalCopies: 2,
    availableCopies: 1,
    status: 'available',
    isPublished: true,
  },
  {
    id: 'book-vazha-tales',
    titleKa: 'ვაჟა-ფშაველა — შვლის ნუკრის ნაამბობი',
    titleEs: 'Vazha-Pshavela — El Relato del Cerivatillo',
    titleEu: 'Vazha-Pshavela — Oreinkumearen Kontakizuna',
    author: 'ვაჟა-ფშაველა',
    ageGroup: '7–13 წელი',
    category: 'ლიტერატურა',
    descriptionKa: 'ბუნების სიყვარულითა და თანაგრძნობით სავსე ქართული კლასიკური მოთხრობები საბავშვო გამოცემაში.',
    descriptionEs: 'Clásicos relatos de naturaleza y humanidad de Vazha-Pshavela.',
    descriptionEu: 'Naturari eta gizatasunari buruzko Vazha-Pshavelaren kontakizun klasikoak.',
    imageUrl: IMAGES.libraryShowcase,
    totalCopies: 3,
    availableCopies: 3,
    status: 'available',
    isPublished: true,
  },
];

export const INITIAL_EVENTS: SchoolEvent[] = [
  {
    id: 'event-deda-ena-day-2026',
    titleKa: 'ქართული ენის დღე ვიტორია-გასტეიზში',
    titleEs: 'Día de la Lengua Georgiana en Vitoria-Gasteiz',
    titleEu: 'Georgieraren Eguna Vitoria-Gasteizen',
    descriptionKa:
      '14 აპრილის ქართული ენის დღისადმი მიძღვნილი კალიგრაფიის კონკურსი, მხატვრული კითხვა და მოსწავლეთა გამოფენა წმ. გიორგის სამრევლო ცენტრში.',
    descriptionEs:
      'Concurso de caligrafía georgiana, lectura poética y exposición de trabajos escolares en el centro parroquial.',
    descriptionEu:
      'Georgiar kaligrafia lehiaketa, irakurketa poetikoa eta ikasleen lanen erakusketa parrokiako zentroan.',
    eventType: 'upcoming',
    dateLabel: '14 აპრილი · 12:00',
    eventDate: '2026-04-14',
    location: 'Cl. Reyes Católicos, 20, Vitoria-Gasteiz',
    imageUrl: IMAGES.culturalWorkshop,
    isPublished: true,
  },
  {
    id: 'event-christmas-concert-2026',
    titleKa: 'საშობაო ზეიმი და ქართული სიმღერის საღამო',
    titleEs: 'Festival de Navidad y Canto Tradicional Georgiano',
    titleEu: 'Gabonetako Jaialdia eta Georgiar Kantu Gaua',
    descriptionKa:
      'სკოლის მოსწავლეების მიერ მომზადებული საშობაო წარმოდგენა, „ალილო“ და ტრადიციული საბავშვო პროგრამა ქართული დიასპორის ოჯახებისთვის.',
    descriptionEs:
      'Representación navideña infantil, villancicos tradicionales georgianos y encuentro familiar de la diáspora.',
    descriptionEu:
      'Haurren Gabonetako antzezlana, georgiar gabon-kanta tradizionalak eta familien topaketa.',
    eventType: 'upcoming',
    dateLabel: '20 დეკემბერი · 12:30',
    eventDate: '2026-12-20',
    location: 'წმ. გიორგის სამრევლო დარბაზი',
    imageUrl: IMAGES.heroClassroom,
    isPublished: true,
  },
  {
    id: 'project-basque-georgian-bridge',
    titleKa: 'პროექტი „ორი უძველესი ენა — ქართული და ბასკური“',
    titleEs: 'Proyecto "Dos Lenguas Milenarias: Georgiano y Euskera"',
    titleEu: '"Bi Hizkuntza Zahar: Georgiera eta Euskara" Proiektua',
    descriptionKa:
      'მოსწავლეებმა მოამზადეს ილუსტრირებული ორენოვანი კედლის გაზეთი და შეადარეს ქართული და ბასკური სიტყვები, მთის ტრადიციები და ხალხური სიმღერები.',
    descriptionEs:
      'Mural bilingüe y encuentro cultural comparando el léxico, las tradiciones de montaña y el canto popular vasco y georgiano.',
    descriptionEu:
      'Horma-irudi elebiduna eta euskara zein georgieraren hitzak eta mendiko tradizioak uztartzen dituen kultura topaketa.',
    eventType: 'completed',
    dateLabel: '18 ოქტომბერი, 2026',
    eventDate: '2026-10-18',
    location: 'ვიტორია-გასტეიზი, ბასკეთი',
    imageUrl: IMAGES.vitoriaFestival,
    isPublished: true,
  },
  {
    id: 'project-library-opening-2026',
    titleKa: 'ქართული საბავშვო ბიბლიოთეკის გახსნა',
    titleEs: 'Inauguración de la Biblioteca Infantil Georgiana',
    titleEu: 'Georgiar Haur Liburutegiaren Irekiera',
    descriptionKa:
      'ასოციაცია „ქართული სახლის“ თაოსნობით შეიქმნა 100-ზე მეტი ქართული წიგნისგან შემდგარი საბავშვო ბიბლიოთეკა თხოვების სისტემით.',
    descriptionEs:
      'Apertura del catálogo escolar con más de 100 libros infantiles en georgiano disponibles para préstamo semanal.',
    descriptionEu:
      'Georgierazko 100 haur liburu baino gehiago dituen eskolako liburutegiaren irekiera.',
    eventType: 'completed',
    dateLabel: '20 სექტემბერი, 2026',
    eventDate: '2026-09-20',
    location: 'Cl. Reyes Católicos, 20',
    imageUrl: IMAGES.libraryShowcase,
    isPublished: true,
  },
];

export const INITIAL_BLOG_POSTS: BlogPost[] = [
  {
    id: 'blog-new-academic-year',
    titleKa: 'ახალი სასწავლო წლის წარმატებული დასაწყისი ვიტორია-გასტეიზში',
    titleEs: 'Inicio exitoso del nuevo curso escolar en Vitoria-Gasteiz',
    titleEu: 'Ikasturte berriaren hasiera arrakastatsua Vitoria-Gasteizen',
    excerptKa:
      'წმ. ილია მართლის სამრევლო სკოლამ განახლებული სასწავლო პროგრამითა და ახალი საბავშვო ბიბლიოთეკით მიიღო მოსწავლეები ბასკეთის სხვადასხვა ქალაქიდან.',
    excerptEs:
      'La escuela parroquial Ilia Martali da la bienvenida a estudiantes de todo Álava y el País Vasco con programa renovado y biblioteca.',
    excerptEu:
      'Ilia Martali eskolak harrera beroa egin die ikasleei hezkuntza programa berrituarekin eta liburutegiarekin.',
    contentKa:
      'ვიტორია-გასტეიზის წმინდა გიორგის სამრევლოსთან არსებულ ასოციაცია „ქართულ სახლში“ ყოველ კვირას იკრიბებიან ოჯახები, რათა ბავშვებმა შეინარჩუნონ მშობლიური ენა და ფესვები.\n\nწელს განსაკუთრებული ყურადღება დაეთმო ასაკობრივ დიფერენციაციას: დამწყები ჯგუფები თამაშითა და ილუსტრირებული „დედა ენით“ ეცნობიან ანბანს, ხოლო უფროსკლასელები სწავლობენ საქართველოს ისტორიას, გეოგრაფიას და ქართულ ლიტერატურას.\n\nასევე ამოქმედდა სასკოლო ბიბლიოთეკა — მშობლებს უკვე შეუძლიათ ვებგვერდიდან შეარჩიონ და დაჯავშნონ ქართული საბავშვო წიგნები ყოველკვირეული წაღებისთვის.',
    contentEs:
      'Cada domingo las familias georgianas residentes en Vitoria-Gasteiz y alrededores se reúnen en la Asociación Casa Georgiana para compartir lengua y cultura.\n\nEste curso hemos reforzado la división por edades: los más pequeños descubren el alfabeto con Deda Ena y talleres creativos, mientras los mayores profundizan en historia y geografía de Georgia.\n\nAdemás, inauguramos el servicio digital de reserva de libros infantiles de nuestra biblioteca escolar.',
    contentEu:
      'Igandero Vitoria-Gasteizko eta inguruko georgiar familiak biltzen dira Georgiar Etxea elkartean ama hizkuntza eta kultura bizirik mantentzeko.\n\nIkasturte honetan adin taldeak sendotu ditugu eta liburutegi digitaleko liburuak erreserbatzeko aukera berria jarri dugu martxan.',
    author: 'სკოლის პედაგოგიური საბჭო',
    publishedDate: '12 ნოემბერი, 2026',
    imageUrl: IMAGES.heroClassroom,
    isPublished: true,
  },
  {
    id: 'blog-ilia-chavchavadze-legacy',
    titleKa: 'რატომ ატარებს ჩვენი სკოლა წმინდა ილია მართლის სახელს',
    titleEs: 'Por qué nuestra escuela lleva el nombre de San Ilia Martali',
    titleEu: 'Zergatik darama gure eskolak San Ilia Martaliren izena',
    excerptKa:
      '„ენა, მამული, სარწმუნოება“ — ილია ჭავჭავაძის საგანმანათლებლო იდეალები ემიგრაციაში გაზრდილი თაობისთვის.',
    excerptEs:
      '"Lengua, Patria, Fe": los ideales educativos de Ilia Chavchavadze como guía para la nueva generación en la diáspora.',
    excerptEu:
      '"Hizkuntza, Aberria, Fedea": Ilia Chavchavadzeren hezkuntza-balioak diasporako belaunaldi berrientzat.',
    contentKa:
      'წმინდა ილია მართალი (ილია ჭავჭავაძე) ქართული განათლებისა და ეროვნული თვითშეგნების უმთავრესი სიმბოლოა. ჩვენი სკოლის გერბზეც წიგნი სწორედ მისი პორტრეტითა და ქართული დროშით იშლება.\n\nემიგრაციაში ცხოვრებისას სკოლა ხდება სივრცე, სადაც ბავშვები თავისუფლად საუბრობენ ქართულად, პატივს სცემენ მასპინძელ ბასკურ და ესპანურ კულტურას და ამავე დროს მყარად დგანან საკუთარ ფესვებზე.',
    contentEs:
      'San Ilia Martali (Ilia Chavchavadze) representa el renacimiento educativo y cultural de Georgia. En nuestro emblema escolar, el árbol del conocimiento brota de un libro abierto con su retrato y la bandera de las cinco cruces.',
    contentEu:
      'San Ilia Martali Georgiako hezkuntza eta kulturaren ikur nagusia da. Gure eskolako armarrian ere zuhaitza liburu ireki batetik jaiotzen da.',
    author: 'მასწავლებელთა კოლექტივი',
    publishedDate: '28 ოქტომბერი, 2026',
    imageUrl: IMAGES.culturalWorkshop,
    isPublished: true,
  },
  {
    id: 'blog-reading-at-home',
    titleKa: 'როგორ შევაყვაროთ ბავშვებს ქართული კითხვა ესპანეთში',
    titleEs: 'Cómo fomentar la lectura en georgiano en casa',
    titleEu: 'Nola sustatu georgierazko irakurketa etxean',
    excerptKa:
      'პრაქტიკული რჩევები მშობლებისთვის: საღამოს ზღაპრები, აუდიო-მასალები და ბიბლიოთეკის წიგნების ყოველკვირეული გაცვლა.',
    excerptEs:
      'Consejos prácticos para familias bilingües y trilingües: lectura compartida, cuentos populares y préstamo semanal.',
    excerptEu:
      'Familia eleaniztunentzako aholku praktikoak: ipuinak elkarrekin irakurtzea eta asteroko maileguak.',
    contentKa:
      'ბავშვებისთვის, რომლებიც ყოველდღიურად ესპანურ და ბასკურ სკოლებში სწავლობენ, მშობლიურ ენაზე კითხვის ჩვევის ჩამოყალიბება ოჯახური სიხარულის ნაწილი უნდა იყოს.\n\nგირჩევთ ყოველ კვირას სკოლიდან ერთი ახალი წიგნის წაღებას და დღეში 15 წუთით ერთად კითხვას.',
    contentEs:
      'Para los niños que estudian diariamente en euskera y castellano, leer 15 minutos diarios un libro en georgiano fortalece el vínculo afectivo con la lengua materna.',
    contentEu:
      'Egunero euskaraz eta gaztelaniaz ikasten duten haurrentzat, egunean 15 minutuz georgieraz irakurtzeak hizkuntzarekiko lotura sendotzen du.',
    author: 'ბიბლიოთეკის კურატორი',
    publishedDate: '15 ოქტომბერი, 2026',
    imageUrl: IMAGES.libraryShowcase,
    isPublished: true,
  },
];

export const INITIAL_E_MATERIALS: ElectronicMaterial[] = [
  {
    id: 'mat-alphabet-workbook',
    titleKa: 'ქართული ანბანის სავარჯიშო რვეული (ა–ჰ)',
    titleEs: 'Cuaderno de Práctica del Alfabeto Georgiano',
    titleEu: 'Georgiar Alfabetoaren Praktika Koadernoa',
    descriptionKa: 'ასოების გამოწერის, გაფერადებისა და მარტივი სიტყვების შედგენის დასაბეჭდი სავარჯიშოები.',
    descriptionEs: 'Fichas imprimibles de caligrafía, trazos y primeras palabras en georgiano.',
    descriptionEu: 'Kaligrafia eta lehen hitzak lantzeko inprimatzeko fitxak.',
    subject: 'language',
    format: 'PDF',
    ageGroup: '5–8 წელი',
    resourceUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
  {
    id: 'mat-history-timeline',
    titleKa: 'საქართველოს ისტორიის ილუსტრირებული ქრონოლოგია',
    titleEs: 'Línea Temporal Ilustrada de la Historia de Georgia',
    titleEu: 'Georgiako Historiaren Denbora-Lerro Ilustratua',
    descriptionKa: 'ფარნავაზ მეფიდან, წმინდა ნინოს მისიიდან და დავით აღმაშენებლიდან დღემდე — საგაკვეთილო ბარათები.',
    descriptionEs: 'Tarjetas educativas desde el Reino de Iberia y David el Constructor hasta la actualidad.',
    descriptionEu: 'Iberiako Erresumatik gaur egunera arteko hezkuntza-txartelak.',
    subject: 'history',
    format: 'Worksheet',
    ageGroup: '8–15 წელი',
    resourceUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
  {
    id: 'mat-geography-map',
    titleKa: 'საქართველოს კუთხეების ინტერაქტიული რუკა და სავარჯიშო',
    titleEs: 'Mapa y Ejercicios de las Regiones de Georgia',
    titleEu: 'Georgiako Eskualdeen Mapa eta Ariketak',
    descriptionKa: 'ქართლი, კახეთი, იმერეთი, სამეგრელო, სვანეთი, აჭარა, გურია, რაჭა, მესხეთი — კონტურული რუკები.',
    descriptionEs: 'Mapas mudos y actividades sobre las provincias históricas, ríos y montañas del Cáucaso.',
    descriptionEu: 'Eskualde historikoak, ibaiak eta Kaukasoko mendiak lantzeko mapak.',
    subject: 'geography',
    format: 'PDF',
    ageGroup: '7–14 წელი',
    resourceUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
  {
    id: 'mat-folk-songs-audio',
    titleKa: 'ქართული ხალხური სიმღერები და ლექსები ბავშვებისთვის',
    titleEs: 'Canciones Populares y Poemas Infantiles (Audio/Video)',
    titleEu: 'Haurrentzako Herri Kantak eta Poemak',
    descriptionKa: 'საგუნდო მეცადინეობებისთვის შერჩეული სიმღერების ტექსტები და მოსასმენი ჩანაწერები.',
    descriptionEs: 'Repertorio coral escolar con letras en georgiano y grabaciones de apoyo para practicar en casa.',
    descriptionEu: 'Etxean praktikatzeko eskolako abesbatzaren kantuak eta hitzak.',
    subject: 'culture',
    format: 'Audio',
    ageGroup: '5–16 წელი',
    resourceUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
];

export const INITIAL_GALLERY: GalleryItem[] = [
  {
    id: 'gal-sunday-classroom',
    titleKa: 'საკვირაო გაკვეთილი — ქართული ენა და ანბანი',
    titleEs: 'Clase dominical de lengua y alfabeto georgiano',
    titleEu: 'Igandeko georgiera eta alfabeto klasea',
    category: 'school',
    dateLabel: 'ნოემბერი 2026',
    imageUrl: IMAGES.heroClassroom,
    images: [IMAGES.heroClassroom, IMAGES.libraryShowcase, IMAGES.culturalWorkshop],
    showInAbout: true,
    isPublished: true,
  },
  {
    id: 'gal-cultural-workshop',
    titleKa: 'ქართული ორნამენტებისა და ზღაპრების სახელოსნო',
    titleEs: 'Taller de ornamentos tradicionales y cuentos',
    titleEu: 'Apaingarri tradizionalen eta ipuinen tailerra',
    category: 'events',
    dateLabel: 'ოქტომბერი 2026',
    imageUrl: IMAGES.culturalWorkshop,
    images: [IMAGES.culturalWorkshop, IMAGES.vitoriaFestival, IMAGES.heroClassroom],
    showInAbout: false,
    isPublished: true,
  },
  {
    id: 'gal-library-table',
    titleKa: 'სასკოლო ბიბლიოთეკის ახალი წიგნების კოლექცია',
    titleEs: 'Nueva colección de nuestra biblioteca escolar',
    titleEu: 'Eskolako liburutegiko bilduma berria',
    category: 'library',
    dateLabel: 'სექტემბერი 2026',
    imageUrl: IMAGES.libraryShowcase,
    images: [IMAGES.libraryShowcase, IMAGES.heroClassroom],
    showInAbout: false,
    isPublished: true,
  },
  {
    id: 'gal-vitoria-plaza',
    titleKa: 'ქართულ-ბასკური თემის კულტურული შეკრება ვიტორიაში',
    titleEs: 'Encuentro cultural comunitario en Vitoria-Gasteiz',
    titleEu: 'Komunitatearen kultura topaketa Vitoria-Gasteizen',
    category: 'community',
    dateLabel: 'ოქტომბერი 2026',
    imageUrl: IMAGES.vitoriaFestival,
    images: [IMAGES.vitoriaFestival, IMAGES.culturalWorkshop],
    showInAbout: true,
    isPublished: true,
  },
];

export const INITIAL_ABOUT_FALLBACK = {
  aboutHistoryKa:
    'წმინდა ილია მართლის სახელობის საკვირაო სკოლა დაარსდა ქალაქ ვიტორია-გასტეიზში ასოციაცია „ქართული სახლისა“ და წმინდა გიორგის ქართული სამრევლოს ერთობლივი ძალისხმევით.\n\nსკოლის შექმნის მთავარი მიზანი იყო ესპანეთსა და ბასკეთის მხარეში მცხოვრები ქართველი ბავშვებისთვის მშობლიური ენის, ისტორიის, გეოგრაფიისა და ტრადიციების სისტემური სწავლების ხელმისაწვდომი, თბილი და უსაფრთხო გარემოს შექმნა.\n\nდაარსების დღიდან სკოლამ გააერთიანა პედაგოგები, მშობლები და კულტურული ინიციატივების მხარდამჭერები: ჩამოყალიბდა ასაკობრივი ჯგუფები, გაიხსნა ქართული საბავშვო ბიბლიოთეკა და ჩაეყარა საფუძველი ბასკურ-ქართულ შემოქმედებით პროექტებს.',
  aboutHistoryEs:
    'La Escuela Dominical San Ilia Martali nació en Vitoria-Gasteiz gracias a la iniciativa conjunta de la Asociación Cultural "Casa Georgiana" y la Parroquia Georgiana de San Jorge.\n\nSu objetivo fundacional es ofrecer a los niños y jóvenes georgianos residentes en el País Vasco y Álava un espacio educativo cercano para conservar y cultivar la lengua materna, la historia, la geografía y las tradiciones culturales.\n\nDesde sus inicios, el centro ha reunido a familias y docentes voluntarios, consolidando grupos por edades, inaugurando la biblioteca infantil georgiana y promoviendo encuentros interculturales vasco-georgianos.',
  aboutHistoryEu:
    'San Ilia Martali Igandeko Eskola Vitoria-Gasteizen sortu zen "Georgiar Etxea" Kultura Elkartearen eta San Jorge Georgiar Parrokiaren elkarlanari esker.\n\nEskolaren helburu nagusia Euskal Herrian bizi diren haur eta gazte georgiarrei ama hizkuntza, historia, geografia eta kultura-tradizioak ikasteko gune bero eta egonkorra eskaintzea da.\n\nHasieratik, irakasleak eta familiak elkartu ditu adinaren araberako taldeekin, haurrentzako liburutegiarekin eta euskal-georgiar kultura proiektuekin.',

  aboutRulesKa:
    '• სასწავლო შეხვედრები ტარდება ყოველ კვირას, 11:00-დან 14:30 საათამდე, Cl. Reyes Católicos, 20-ში მდებარე სამრევლო-სასკოლო სივრცეში.\n• სასურველია მოსწავლეების დროული გამოცხადება და სასკოლო რვეულებისა და ბიბლიოთეკის წიგნების მოფრთხილება.\n• მშობლებსა და მასწავლებლებს შორის ურთიერთობა ეფუძნება ურთიერთპატივისცემას, თანამშრომლობასა და ბავშვებისადმი კეთილგანწყობილ დამოკიდებულებას.\n• სკოლის ბიბლიოთეკიდან წიგნის გატანა შესაძლებელია წინასწარი ონლაინ დაჯავშნით ან საკვირაო შეხვედრაზე ბიბლიოთეკართან შეთანხმებით.',
  aboutRulesEs:
    '• Las clases se celebran todos los domingos de 11:00 a 14:30 en el centro escolar situado en Cl. Reyes Católicos, 20 (Vitoria-Gasteiz).\n• Se ruega puntualidad en la entrada y recogida del alumnado, así como el cuidado de los materiales escolares y libros prestados.\n• La convivencia escolar se basa en el respeto mutuo entre familias, docentes y alumnado.\n• El préstamo de libros de la biblioteca escolar se realiza mediante reserva previa en la web o coordinación directa cada domingo.',
  aboutRulesEu:
    '• Eskola saioak igandero izaten dira, 11:00etatik 14:30era, Cl. Reyes Católicos 20ko zentroan (Vitoria-Gasteiz).\n• Garaiz iristea eta ikasmateriala zein mailegatutako liburuak zaintzea eskatzen da.\n• Eskolako elkarbizitza familien, irakasleen eta ikasleen arteko errespetuan oinarritzen da.\n• Liburutegiko liburuen mailegua webguneko erreserbaren bidez edo igandeko saioan koordinatzen da.',

  aboutAdmissionsKa:
    'სკოლაში მიიღებიან 5-დან 16 წლამდე მოსწავლეები ქართული ენის ცოდნის ნებისმიერი დონით — როგორც დამწყები, ისე თავისუფლად მოსაუბრე ბავშვები.\n\nმოსწავლეთა რეგისტრაცია მიმდინარეობს საიტზე განთავსებული ონლაინ განაცხადის ფორმით. განაცხადის მიღების შემდეგ სკოლის ადმინისტრაცია და მასწავლებლები უკავშირდებიან მშობელს ასაკობრივი ჯგუფისა და გრაფიკის დასაზუსტებლად.\n\nთუ წლიური რეგისტრაცია დროებით დახურულია, შეგიძლიათ მოგვწეროთ საკონტაქტო ფორმით ან დაგვიკავშირდეთ ტელეფონზე +34 633 11 60 20.',
  aboutAdmissionsEs:
    'Pueden matricularse niños y jóvenes de 5 a 16 años con cualquier nivel de georgiano: desde principiantes que comienzan con el alfabeto hasta estudiantes que ya leen y escriben.\n\nLa inscripción se solicita a través del formulario en línea disponible en la página principal. Tras recibir la solicitud, el equipo docente contacta con la familia para asignar el grupo de edad adecuado.\n\nSi el periodo anual estuviera cerrado temporalmente, las familias pueden escribir mediante el formulario de contacto o llamar al +34 633 11 60 20.',
  aboutAdmissionsEu:
    '5 eta 16 urte bitarteko haur eta gazteek eman dezakete izena, edozein georgiera mailarekin: hasiberriek zein dagoeneko irakurri eta idazten dutenek.\n\nIzen-ematea hasierako orriko lineako inprimakiaren bidez egiten da. Eskaera jaso ondoren, irakasleak familiarekin harremanetan jartzen dira dagokion taldea zehazteko.\n\nUrteko matrikula aldi baterako itxita badago, kontaktu inprimakiaren bidez edo +34 633 11 60 20 telefonora deituta idatz dezakezue.',

  aboutOtherKa:
    'სკოლის საქმიანობას კოორდინაციას უწევს ასოციაცია „ქართული სახლი“ (Vitoria-Gasteiz) მშობელთა ჩართულობითა და სათემო მხარდაჭერით. ქვემოთ შეგიძლიათ გაეცნოთ სკოლის საჯარო დოკუმენტებს, წესდებასა და სასწავლო ცნობებს.',
  aboutOtherEs:
    'La actividad escolar es coordinada por la Asociación "Casa Georgiana" de Vitoria-Gasteiz con la colaboración activa de familias y voluntarios. A continuación puede consultar los documentos públicos y normativas vigentes.',
  aboutOtherEu:
    'Eskolaren jarduera Vitoria-Gasteizko "Georgiar Etxea" Elkarteak koordinatzen du familien laguntzarekin. Jarraian eskolako dokumentu publikoak eta araudiak kontsulta ditzakezue.',
} as const;

export const INITIAL_PUBLIC_DOCUMENTS: PublicDocument[] = [
  {
    id: 'doc-school-charter-2026',
    titleKa: 'ასოციაცია „ქართული სახლისა“ და საკვირაო სკოლის წესდება და მისია',
    titleEs: 'Estatutos y Misión de la Asociación Casa Georgiana y la Escuela',
    titleEu: '"Georgiar Etxea" Elkartearen eta Eskolaren Estatutuak eta Misioa',
    descriptionKa: 'სკოლის დაფუძნების მიზნები, მმართველობის სტრუქტურა და კულტურულ-საგანმანათლებლო პრინციპები.',
    descriptionEs: 'Objetivos fundacionales, estructura organizativa y principios educativos de la escuela.',
    descriptionEu: 'Eskolaren sorrera-helburuak, antolaketa-egitura eta hezkuntza-printzipioak.',
    docType: 'statute',
    dateLabel: '2026',
    documentUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
  {
    id: 'doc-internal-rules-2026',
    titleKa: 'სკოლის შინაგანაწესი და ქცევის წესები მოსწავლეთა და მშობელთათვის',
    titleEs: 'Reglamento de Régimen Interno y Normas de Convivencia Escolar',
    titleEu: 'Eskolako Barne Araudia eta Elkarbizitza Arauak',
    descriptionKa: 'დასწრების წესი, გაკვეთილების განრიგი, უსაფრთხოება და სასკოლო ბიბლიოთეკით სარგებლობის პირობები.',
    descriptionEs: 'Normas de asistencia, horarios dominicales, seguridad y reglamento de préstamo bibliotecario.',
    descriptionEu: 'Bertaratze-arauak, igandeetako ordutegiak, segurtasuna eta liburutegiaren mailegu-arauak.',
    docType: 'rules',
    dateLabel: '2026–2027',
    documentUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
  {
    id: 'doc-admissions-guide-2026',
    titleKa: 'მიღების წესი და სასწავლო ჯგუფებში ჩარიცხვის გზამკვლევი',
    titleEs: 'Guía de Admisión y Matriculación por Grupos de Edad',
    titleEu: 'Onarpen Gida eta Adin Taldeen Matrikulazioa',
    descriptionKa: 'ასაკობრივი ჯგუფების განაწილება, საჭირო ინფორმაცია და პირველ კვირა დღეს სასკოლო შეხვედრის პირობები.',
    descriptionEs: 'Distribución por niveles y edades, requisitos de inscripción y bienvenida a nuevas familias.',
    descriptionEu: 'Mailen eta adinen banaketa, izen-emate baldintzak eta familia berrientzako harrera.',
    docType: 'admissions',
    dateLabel: '2026–2027',
    documentUrl: 'https://www.facebook.com/ilia.martali.skola',
    isPublished: true,
  },
];

export const INITIAL_PARTNERS: Partner[] = [
  {
    id: 'partner-st-george-parish',
    nameKa: 'ვიტორია-გასტეიზის წმ. გიორგის ქართული სამრევლო',
    nameEs: 'Parroquia Ortodoxa Georgiana San Jorge de Vitoria-Gasteiz',
    nameEu: 'Vitoria-Gasteizko San Jorge Georgiar Parrokia',
    descriptionKa: 'სკოლის დამფუძნებელი სულიერი და საგანმანათლებლო კერა Cl. Reyes Católicos, 20-ში.',
    descriptionEs: 'Sede parroquial y pilar comunitario que acoge nuestra escuela dominical en Vitoria-Gasteiz.',
    descriptionEu: 'Gure igandeko eskola hartzen duen parrokia eta komunitate gunea.',
    websiteUrl: 'https://www.facebook.com/ilia.martali.skola',
    category: 'სამრევლო ცენტრი',
    isPublished: true,
  },
  {
    id: 'partner-georgian-house',
    nameKa: 'ასოციაცია „ქართული სახლი“ (Vitoria-Gasteiz)',
    nameEs: 'Asociación Cultural "Casa Georgiana"',
    nameEu: '"Georgiar Etxea" Kultura Elkartea',
    descriptionKa: 'ბასკეთში მცხოვრები ქართველი ემიგრანტების კულტურული ასოციაცია და სკოლის ორგანიზატორი.',
    descriptionEs: 'Asociación de familias y miembros de la diáspora georgiana en el País Vasco.',
    descriptionEu: 'Euskal Herriko georgiar familien eta diasporaren kultura elkartea.',
    websiteUrl: 'https://www.facebook.com/ilia.martali.skola',
    category: 'საკვირაო ასოციაცია',
    isPublished: true,
  },
  {
    id: 'partner-basque-cultural-network',
    nameKa: 'ბასკურ-ქართული კულტურული მეგობრობის ინიციატივა',
    nameEs: 'Iniciativa de Amistad Cultural Vasco-Georgiana',
    nameEu: 'Euskal-Georgiar Kultura Adiskidetasun Ekimena',
    descriptionKa: 'ერთობლივი კულტურული საღამოები, გამოფენები და ინტეგრაციის პროექტები არაბას მხარეში.',
    descriptionEs: 'Colaboración en festivales interculturales, música tradicional y actividades educativas en Álava.',
    descriptionEu: 'Arabako kultura arteko jaialdietan eta hezkuntza jardueretan lankidetza.',
    websiteUrl: '',
    category: 'კულტურული პარტნიორი',
    isPublished: true,
  },
];

export const INITIAL_POLLS: Poll[] = [
  {
    id: 'poll-cultural-workshop-2026',
    questionKa: 'რომელი შემოქმედებითი სახელოსნო დავამატოთ საკვირაო სკოლაში მომდევნო თვეში?',
    questionEs: '¿Qué taller creativo te gustaría añadir el próximo mes en la escuela?',
    questionEu: 'Zein sormen tailer gehitu nahi zenuke datorren hilean eskolan?',
    descriptionKa:
      'თქვენი ხმა დაეხმარება პედაგოგებს დაგეგმონ ბავშვებისთვის ყველაზე საინტერესო დამატებითი წრე.',
    descriptionEs:
      'Vuestro voto ayudará al equipo docente a organizar la actividad extraescolar más solicitada.',
    descriptionEu:
      'Zuen botoak irakasleei lagunduko die haurrentzako tailer interesgarriena antolatzen.',
    options: [
      {
        labelKa: 'ქართული კალიგრაფიისა და ორნამენტების სახელოსნო',
        labelEs: 'Taller de caligrafía georgiana y ornamentos',
        labelEu: 'Georgiar kaligrafia eta apaingarrien tailerra',
      },
      {
        labelKa: 'ქართული ხალხური სიმღერისა და გუნდის წრე',
        labelEs: 'Coro infantil y canto polifónico georgiano',
        labelEu: 'Haur abesbatza eta kantu polifoniko georgiarra',
      },
      {
        labelKa: 'ქართული თეატრალური დადგმა და მხატვრული კითხვა',
        labelEs: 'Teatro infantil y declamación literaria',
        labelEu: 'Haur antzerkia eta irakurketa artistikoa',
      },
      {
        labelKa: 'ისტორიულ-გეოგრაფიული ვიქტორინა და თამაშები',
        labelEs: 'Yincana y juegos de historia y geografía',
        labelEu: 'Historia eta geografia jolasak eta lehiaketak',
      },
    ],
    counts: { o0: 14, o1: 19, o2: 9, o3: 11, o4: 0, o5: 0 },
    totalVotes: 53,
    closesAtLabel: 'მიმდინარე გამოკითხვა',
    allowVoting: true,
    isPublished: true,
    isSeedOnly: true,
  },
  {
    id: 'poll-spring-excursion-2026',
    questionKa: 'საგაზაფხულო ოჯახური ექსკურსიისთვის რომელ ფორმატს ანიჭებთ უპირატესობას?',
    questionEs: '¿Qué formato preferís para la excursión familiar de primavera?',
    questionEu: 'Zein formatu nahiago duzue udaberriko familiarteko txangorako?',
    descriptionKa: 'ბასკეთისა და რიოხის მხარეში ერთობლივი საკვირაო გასვლის დაგეგმვა მშობლების მონაწილეობით.',
    descriptionEs: 'Planificación de la jornada de convivencia al aire libre para familias y alumnado.',
    descriptionEu: 'Familientzako eta ikasleentzako udaberriko jardunaldiaren antolaketa.',
    options: [
      {
        labelKa: 'საფეხმავლო გასეირნება ბუნებაში და პიკნიკი (Álava / Gorbeia)',
        labelEs: 'Ruta natural y pícnic familiar (Álava / Gorbeia)',
        labelEu: 'Natura ibilbidea eta piknika familian (Araba / Gorbeia)',
      },
      {
        labelKa: 'მუზეუმისა და ისტორიული ქალაქის მონახულება გიდთან ერთად',
        labelEs: 'Visita cultural a museo y casco histórico',
        labelEu: 'Museo eta hirigune historiko batera bisita kulturala',
      },
      {
        labelKa: 'სპორტული და ტრადიციული თამაშების დღე პარკში',
        labelEs: 'Jornada de juegos tradicionales y deporte en el parque',
        labelEu: 'Kirol eta jolas tradizionalen eguna parkean',
      },
    ],
    counts: { o0: 21, o1: 12, o2: 15, o3: 0, o4: 0, o5: 0 },
    totalVotes: 48,
    closesAtLabel: 'გაზაფხულის სეზონი',
    allowVoting: true,
    isPublished: true,
    isSeedOnly: true,
  },
];
