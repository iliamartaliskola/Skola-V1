import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  INITIAL_BLOG_POSTS,
  INITIAL_BOOKS,
  INITIAL_E_MATERIALS,
  INITIAL_EVENTS,
  INITIAL_GALLERY,
  INITIAL_PARTNERS,
  INITIAL_PUBLIC_DOCUMENTS,
} from '../data/initialContent';
import {
  BlogPost,
  Book,
  BookReservation,
  ContactMessage,
  ElectronicMaterial,
  GalleryItem,
  Partner,
  PublicDocument,
  SchoolEvent,
  SchoolSettings,
  StudentRegistration,
} from '../types';

export const DEFAULT_SCHOOL_SETTINGS: SchoolSettings = {
  registrationOpen: true,
  registrationNoticeKa: '',
  registrationNoticeEs: '',
  registrationNoticeEu: '',
  heroTitleKa: '',
  heroTitleEs: '',
  heroTitleEu: '',
  heroSubtitleKa: '',
  heroSubtitleEs: '',
  heroSubtitleEu: '',
  programLeadKa: '',
  programLeadEs: '',
  programLeadEu: '',
  scheduleKa: '',
  scheduleEs: '',
  scheduleEu: '',
  aboutHistoryKa: '',
  aboutHistoryEs: '',
  aboutHistoryEu: '',
  aboutRulesKa: '',
  aboutRulesEs: '',
  aboutRulesEu: '',
  aboutAdmissionsKa: '',
  aboutAdmissionsEs: '',
  aboutAdmissionsEu: '',
  aboutOtherKa: '',
  aboutOtherEs: '',
  aboutOtherEu: '',
  address: 'Cl. Reyes Católicos, 20, Vitoria-Gasteiz, Spain, 01013',
  phone: '+34 633 11 60 20',
  email: 'ilia.martali.skola@gmail.com',
  facebookUrl: 'https://www.facebook.com/ilia.martali.skola',
  youtubeUrl: 'https://www.youtube.com/@iliamartaliskola',
  gaMeasurementId: '',
  seoDescriptionKa: '',
  seoDescriptionEs: '',
  seoDescriptionEu: '',
};

export function subscribeSchoolSettings(onData: (settings: SchoolSettings) => void) {
  const ref = doc(db, 'settings', 'school');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData({ ...DEFAULT_SCHOOL_SETTINGS, ...(snap.data() as Partial<SchoolSettings>) });
      } else {
        onData(DEFAULT_SCHOOL_SETTINGS);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/school');
    },
  );
}

export async function adminSaveSchoolSettings(settings: SchoolSettings) {
  const path = 'settings/school';
  const rawGaId = (settings.gaMeasurementId || '').trim().toUpperCase();
  const normalizedGaId = /^G-[A-Z0-9]{4,20}$/.test(rawGaId) ? rawGaId : '';
  try {
    await setDoc(doc(db, 'settings', 'school'), {
      registrationOpen: Boolean(settings.registrationOpen),
      registrationNoticeKa: (settings.registrationNoticeKa || '').trim().slice(0, 1500),
      registrationNoticeEs: (settings.registrationNoticeEs || '').trim().slice(0, 1500),
      registrationNoticeEu: (settings.registrationNoticeEu || '').trim().slice(0, 1500),
      heroTitleKa: (settings.heroTitleKa || '').trim().slice(0, 200),
      heroTitleEs: (settings.heroTitleEs || '').trim().slice(0, 200),
      heroTitleEu: (settings.heroTitleEu || '').trim().slice(0, 200),
      heroSubtitleKa: (settings.heroSubtitleKa || '').trim().slice(0, 2000),
      heroSubtitleEs: (settings.heroSubtitleEs || '').trim().slice(0, 2000),
      heroSubtitleEu: (settings.heroSubtitleEu || '').trim().slice(0, 2000),
      programLeadKa: (settings.programLeadKa || '').trim().slice(0, 1500),
      programLeadEs: (settings.programLeadEs || '').trim().slice(0, 1500),
      programLeadEu: (settings.programLeadEu || '').trim().slice(0, 1500),
      scheduleKa: (settings.scheduleKa || '').trim().slice(0, 120),
      scheduleEs: (settings.scheduleEs || '').trim().slice(0, 120),
      scheduleEu: (settings.scheduleEu || '').trim().slice(0, 120),
      aboutHistoryKa: (settings.aboutHistoryKa || '').trim().slice(0, 15000),
      aboutHistoryEs: (settings.aboutHistoryEs || '').trim().slice(0, 15000),
      aboutHistoryEu: (settings.aboutHistoryEu || '').trim().slice(0, 15000),
      aboutRulesKa: (settings.aboutRulesKa || '').trim().slice(0, 15000),
      aboutRulesEs: (settings.aboutRulesEs || '').trim().slice(0, 15000),
      aboutRulesEu: (settings.aboutRulesEu || '').trim().slice(0, 15000),
      aboutAdmissionsKa: (settings.aboutAdmissionsKa || '').trim().slice(0, 15000),
      aboutAdmissionsEs: (settings.aboutAdmissionsEs || '').trim().slice(0, 15000),
      aboutAdmissionsEu: (settings.aboutAdmissionsEu || '').trim().slice(0, 15000),
      aboutOtherKa: (settings.aboutOtherKa || '').trim().slice(0, 15000),
      aboutOtherEs: (settings.aboutOtherEs || '').trim().slice(0, 15000),
      aboutOtherEu: (settings.aboutOtherEu || '').trim().slice(0, 15000),
      address: (settings.address || '').trim().slice(0, 200),
      phone: (settings.phone || '').trim().slice(0, 40),
      email: (settings.email || '').trim().slice(0, 120),
      facebookUrl: (settings.facebookUrl || '').trim().slice(0, 300),
      youtubeUrl: (settings.youtubeUrl || '').trim().slice(0, 300),
      gaMeasurementId: normalizedGaId,
      seoDescriptionKa: (settings.seoDescriptionKa || '').trim().slice(0, 320),
      seoDescriptionEs: (settings.seoDescriptionEs || '').trim().slice(0, 320),
      seoDescriptionEu: (settings.seoDescriptionEu || '').trim().slice(0, 320),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function checkIsAdminUser(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified) return false;
  if (email === ADMIN_BOOTSTRAP_EMAIL) return true;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', uid));
    return adminSnap.exists();
  } catch {
    return false;
  }
}

function getCreatedAtMillis(data: Record<string, unknown>): number {
  const ts = data.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts) {
    if (typeof ts.toMillis === 'function') return ts.toMillis();
    if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  }
  const id = typeof data.id === 'string' ? data.id : '';
  const idMatch = id.match(/-(\d{12,15})$/);
  if (idMatch) {
    const parsed = Number(idMatch[1]);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function subscribePublicCollection<T>(
  collectionName: string,
  onData: (items: T[]) => void,
  onError?: (err: unknown) => void,
) {
  const q = query(collection(db, collectionName), where('isPublished', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
        .sort((a, b) => getCreatedAtMillis(b) - getCreatedAtMillis(a)) as unknown as T[];
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, collectionName);
    },
  );
}

export function subscribeAdminCollection<T>(
  collectionName: string,
  orderField: string,
  onData: (items: T[]) => void,
  onError?: (err: unknown) => void,
) {
  const q = query(collection(db, collectionName), orderBy(orderField, 'desc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, collectionName);
    },
  );
}

export async function submitBookReservation(payload: {
  bookId: string;
  bookTitle: string;
  parentName: string;
  studentName: string;
  contactPhone: string;
  contactEmail: string;
  pickupDate: string;
  notes?: string;
  bookExistsInDb: boolean;
}) {
  if (payload.bookExistsInDb) {
    const path = 'bookReservations';
    try {
      await addDoc(collection(db, path), {
        bookId: payload.bookId,
        bookTitle: payload.bookTitle.slice(0, 160),
        parentName: payload.parentName.trim().slice(0, 120),
        studentName: payload.studentName.trim().slice(0, 120),
        contactPhone: payload.contactPhone.trim().slice(0, 40),
        contactEmail: payload.contactEmail.trim().slice(0, 120),
        pickupDate: payload.pickupDate.trim().slice(0, 30),
        notes: (payload.notes || '').trim().slice(0, 500),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return 'reservation';
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    // Fallback before admin initializes catalog in Firestore: record safely as a contact/library inquiry
    const path = 'contactMessages';
    try {
      await addDoc(collection(db, path), {
        senderName: payload.parentName.trim().slice(0, 100),
        email: payload.contactEmail.trim().slice(0, 120),
        phone: payload.contactPhone.trim().slice(0, 40),
        subject: `წიგნის დაჯავშნა: ${payload.bookTitle}`.slice(0, 150),
        message: `მოსწავლე: ${payload.studentName} | წაღების თარიღი: ${payload.pickupDate} | ${payload.notes || ''}`.slice(0, 1500),
        status: 'unread',
        createdAt: serverTimestamp(),
      });
      return 'inquiry';
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function submitStudentRegistration(payload: {
  studentName: string;
  age: number;
  georgianLevel: 'beginner' | 'intermediate' | 'fluent';
  parentName: string;
  phone: string;
  email: string;
  notes?: string;
  consent: boolean;
}) {
  const path = 'studentRegistrations';
  try {
    await addDoc(collection(db, path), {
      studentName: payload.studentName.trim().slice(0, 120),
      age: Math.max(3, Math.min(18, Math.round(payload.age))),
      georgianLevel: payload.georgianLevel,
      parentName: payload.parentName.trim().slice(0, 120),
      phone: payload.phone.trim().slice(0, 40),
      email: payload.email.trim().slice(0, 120),
      notes: (payload.notes || '').trim().slice(0, 600),
      consent: Boolean(payload.consent),
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitContactMessage(payload: {
  senderName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}) {
  const path = 'contactMessages';
  try {
    await addDoc(collection(db, path), {
      senderName: payload.senderName.trim().slice(0, 100),
      email: payload.email.trim().slice(0, 120),
      phone: (payload.phone || '').trim().slice(0, 40),
      subject: payload.subject.trim().slice(0, 150),
      message: payload.message.trim().slice(0, 1500),
      status: 'unread',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- Admin Operations ---

export async function seedInitialContentToFirestore(): Promise<number> {
  const existingBooks = await getDocs(collection(db, 'books'));
  const batch = writeBatch(db);
  let count = 0;

  if (existingBooks.empty) {
    for (const b of INITIAL_BOOKS) {
      batch.set(doc(db, 'books', b.id), {
        titleKa: b.titleKa,
        titleEs: b.titleEs || '',
        titleEu: b.titleEu || '',
        author: b.author,
        ageGroup: b.ageGroup,
        category: b.category,
        descriptionKa: b.descriptionKa || '',
        descriptionEs: b.descriptionEs || '',
        descriptionEu: b.descriptionEu || '',
        imageUrl: b.imageUrl || '',
        totalCopies: b.totalCopies,
        availableCopies: b.availableCopies,
        status: b.status,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  const existingEvents = await getDocs(collection(db, 'events'));
  if (existingEvents.empty) {
    for (const ev of INITIAL_EVENTS) {
      batch.set(doc(db, 'events', ev.id), {
        titleKa: ev.titleKa,
        titleEs: ev.titleEs || '',
        titleEu: ev.titleEu || '',
        descriptionKa: ev.descriptionKa,
        descriptionEs: ev.descriptionEs || '',
        descriptionEu: ev.descriptionEu || '',
        eventType: ev.eventType,
        dateLabel: ev.dateLabel,
        location: ev.location,
        imageUrl: ev.imageUrl || '',
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  const existingBlog = await getDocs(collection(db, 'blogPosts'));
  if (existingBlog.empty) {
    for (const post of INITIAL_BLOG_POSTS) {
      batch.set(doc(db, 'blogPosts', post.id), {
        titleKa: post.titleKa,
        titleEs: post.titleEs || '',
        titleEu: post.titleEu || '',
        excerptKa: post.excerptKa,
        excerptEs: post.excerptEs || '',
        excerptEu: post.excerptEu || '',
        contentKa: post.contentKa,
        contentEs: post.contentEs || '',
        contentEu: post.contentEu || '',
        author: post.author,
        publishedDate: post.publishedDate,
        imageUrl: post.imageUrl || '',
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  const existingMaterials = await getDocs(collection(db, 'eMaterials'));
  if (existingMaterials.empty) {
    for (const mat of INITIAL_E_MATERIALS) {
      batch.set(doc(db, 'eMaterials', mat.id), {
        titleKa: mat.titleKa,
        titleEs: mat.titleEs || '',
        titleEu: mat.titleEu || '',
        descriptionKa: mat.descriptionKa,
        descriptionEs: mat.descriptionEs || '',
        descriptionEu: mat.descriptionEu || '',
        subject: mat.subject,
        format: mat.format,
        ageGroup: mat.ageGroup,
        resourceUrl: mat.resourceUrl,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  const existingGallery = await getDocs(collection(db, 'galleryItems'));
  if (existingGallery.empty) {
    for (const item of INITIAL_GALLERY) {
      batch.set(doc(db, 'galleryItems', item.id), {
        titleKa: item.titleKa,
        titleEs: item.titleEs || '',
        titleEu: item.titleEu || '',
        category: item.category,
        dateLabel: item.dateLabel,
        imageUrl: item.imageUrl,
        images: (item.images && item.images.length > 0 ? item.images : [item.imageUrl])
          .map((u) => u.trim().slice(0, 500))
          .filter(Boolean)
          .slice(0, 30),
        showInAbout: Boolean(item.showInAbout),
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  const existingDocs = await getDocs(collection(db, 'publicDocuments'));
  if (existingDocs.empty) {
    for (const d of INITIAL_PUBLIC_DOCUMENTS) {
      batch.set(doc(db, 'publicDocuments', d.id), {
        titleKa: d.titleKa,
        titleEs: d.titleEs || '',
        titleEu: d.titleEu || '',
        descriptionKa: d.descriptionKa || '',
        descriptionEs: d.descriptionEs || '',
        descriptionEu: d.descriptionEu || '',
        docType: d.docType,
        dateLabel: d.dateLabel,
        documentUrl: d.documentUrl,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  const existingPartners = await getDocs(collection(db, 'partners'));
  if (existingPartners.empty) {
    for (const partner of INITIAL_PARTNERS) {
      batch.set(doc(db, 'partners', partner.id), {
        nameKa: partner.nameKa,
        nameEs: partner.nameEs || '',
        nameEu: partner.nameEu || '',
        descriptionKa: partner.descriptionKa,
        descriptionEs: partner.descriptionEs || '',
        descriptionEu: partner.descriptionEu || '',
        websiteUrl: partner.websiteUrl || '',
        category: partner.category,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  if (count > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
    }
  }
  return count;
}

export async function seedInitialPartnersToFirestore(): Promise<number> {
  const existingPartners = await getDocs(collection(db, 'partners'));
  const existingIds = new Set(existingPartners.docs.map((d) => d.id));
  const batch = writeBatch(db);
  let count = 0;

  for (const partner of INITIAL_PARTNERS) {
    if (!existingIds.has(partner.id)) {
      batch.set(doc(db, 'partners', partner.id), {
        nameKa: partner.nameKa,
        nameEs: partner.nameEs || '',
        nameEu: partner.nameEu || '',
        descriptionKa: partner.descriptionKa,
        descriptionEs: partner.descriptionEs || '',
        descriptionEu: partner.descriptionEu || '',
        websiteUrl: partner.websiteUrl || '',
        category: partner.category,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  if (count > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'partners_seed');
    }
  }
  return count;
}

export async function seedInitialPublicDocumentsToFirestore(): Promise<number> {
  const existingDocs = await getDocs(collection(db, 'publicDocuments'));
  const existingIds = new Set(existingDocs.docs.map((d) => d.id));
  const batch = writeBatch(db);
  let count = 0;

  for (const d of INITIAL_PUBLIC_DOCUMENTS) {
    if (!existingIds.has(d.id)) {
      batch.set(doc(db, 'publicDocuments', d.id), {
        titleKa: d.titleKa,
        titleEs: d.titleEs || '',
        titleEu: d.titleEu || '',
        descriptionKa: d.descriptionKa || '',
        descriptionEs: d.descriptionEs || '',
        descriptionEu: d.descriptionEu || '',
        docType: d.docType,
        dateLabel: d.dateLabel,
        documentUrl: d.documentUrl,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
  }

  if (count > 0) {
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'publicDocuments_seed');
    }
  }
  return count;
}

export async function updateReservationStatus(
  reservation: BookReservation,
  nextStatus: BookReservation['status'],
  booksInDb: Book[],
) {
  const path = `bookReservations/${reservation.id}`;
  try {
    await updateDoc(doc(db, 'bookReservations', reservation.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const book = booksInDb.find((b) => b.id === reservation.bookId);
    if (book) {
      let nextAvailable = book.availableCopies;
      if (
        (reservation.status === 'pending' || reservation.status === 'approved') &&
        nextStatus === 'borrowed'
      ) {
        nextAvailable = Math.max(0, book.availableCopies - 1);
      } else if (reservation.status === 'borrowed' && nextStatus === 'returned') {
        nextAvailable = Math.min(book.totalCopies, book.availableCopies + 1);
      }

      if (nextAvailable !== book.availableCopies) {
        const nextBookStatus: Book['status'] =
          nextAvailable > 0 ? 'available' : 'borrowed';
        await updateDoc(doc(db, 'books', book.id), {
          availableCopies: nextAvailable,
          status: nextBookStatus,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateRegistrationStatus(
  id: string,
  status: StudentRegistration['status'],
) {
  const path = `studentRegistrations/${id}`;
  try {
    await updateDoc(doc(db, 'studentRegistrations', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessage['status'],
) {
  const path = `contactMessages/${id}`;
  try {
    await updateDoc(doc(db, 'contactMessages', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCreateBook(book: Omit<Book, 'id' | 'createdAt' | 'updatedAt'>) {
  const id = `book-${Date.now()}`;
  const path = `books/${id}`;
  try {
    await setDoc(doc(db, 'books', id), {
      ...book,
      titleKa: book.titleKa.trim().slice(0, 160),
      titleEs: (book.titleEs || '').trim().slice(0, 160),
      titleEu: (book.titleEu || '').trim().slice(0, 160),
      author: book.author.trim().slice(0, 120),
      ageGroup: book.ageGroup.trim().slice(0, 40),
      category: book.category.trim().slice(0, 60),
      descriptionKa: (book.descriptionKa || '').trim().slice(0, 2500),
      descriptionEs: (book.descriptionEs || '').trim().slice(0, 2500),
      descriptionEu: (book.descriptionEu || '').trim().slice(0, 2500),
      imageUrl: (book.imageUrl || '').trim().slice(0, 500),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminCreateEvent(event: Omit<SchoolEvent, 'id' | 'createdAt' | 'updatedAt'>) {
  const id = `event-${Date.now()}`;
  const path = `events/${id}`;
  try {
    await setDoc(doc(db, 'events', id), {
      ...event,
      titleKa: event.titleKa.trim().slice(0, 160),
      titleEs: (event.titleEs || '').trim().slice(0, 160),
      titleEu: (event.titleEu || '').trim().slice(0, 160),
      descriptionKa: event.descriptionKa.trim().slice(0, 15000),
      descriptionEs: (event.descriptionEs || '').trim().slice(0, 15000),
      descriptionEu: (event.descriptionEu || '').trim().slice(0, 15000),
      dateLabel: event.dateLabel.trim().slice(0, 60),
      location: event.location.trim().slice(0, 120),
      imageUrl: (event.imageUrl || '').trim().slice(0, 500),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminCreateBlogPost(post: Omit<BlogPost, 'id' | 'createdAt' | 'updatedAt'>) {
  const id = `blog-${Date.now()}`;
  const path = `blogPosts/${id}`;
  try {
    await setDoc(doc(db, 'blogPosts', id), {
      ...post,
      titleKa: post.titleKa.trim().slice(0, 180),
      titleEs: (post.titleEs || '').trim().slice(0, 180),
      titleEu: (post.titleEu || '').trim().slice(0, 180),
      excerptKa: post.excerptKa.trim().slice(0, 1000),
      excerptEs: (post.excerptEs || '').trim().slice(0, 1000),
      excerptEu: (post.excerptEu || '').trim().slice(0, 1000),
      contentKa: post.contentKa.trim().slice(0, 15000),
      contentEs: (post.contentEs || '').trim().slice(0, 15000),
      contentEu: (post.contentEu || '').trim().slice(0, 15000),
      author: post.author.trim().slice(0, 100),
      publishedDate: post.publishedDate.trim().slice(0, 40),
      imageUrl: (post.imageUrl || '').trim().slice(0, 500),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminCreateMaterial(mat: Omit<ElectronicMaterial, 'id' | 'createdAt' | 'updatedAt'>) {
  const id = `mat-${Date.now()}`;
  const path = `eMaterials/${id}`;
  try {
    await setDoc(doc(db, 'eMaterials', id), {
      ...mat,
      titleKa: mat.titleKa.trim().slice(0, 160),
      titleEs: (mat.titleEs || '').trim().slice(0, 160),
      titleEu: (mat.titleEu || '').trim().slice(0, 160),
      descriptionKa: mat.descriptionKa.trim().slice(0, 2000),
      descriptionEs: (mat.descriptionEs || '').trim().slice(0, 2000),
      descriptionEu: (mat.descriptionEu || '').trim().slice(0, 2000),
      ageGroup: mat.ageGroup.trim().slice(0, 40),
      resourceUrl: mat.resourceUrl.trim().slice(0, 500),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function normalizeGalleryImagesList(primaryUrl: string, rawImages?: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const pushUrl = (raw?: string) => {
    const clean = (raw || '').trim().slice(0, 500);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  };
  pushUrl(primaryUrl);
  if (Array.isArray(rawImages)) {
    for (const u of rawImages) {
      if (out.length >= 30) break;
      pushUrl(u);
    }
  }
  return out.slice(0, 30);
}

export async function adminCreateGalleryItem(item: Omit<GalleryItem, 'id' | 'createdAt' | 'updatedAt'>) {
  const id = `gal-${Date.now()}`;
  const path = `galleryItems/${id}`;
  const images = normalizeGalleryImagesList(item.imageUrl, item.images);
  const coverUrl = images[0] || item.imageUrl.trim().slice(0, 500);
  try {
    await setDoc(doc(db, 'galleryItems', id), {
      ...item,
      titleKa: item.titleKa.trim().slice(0, 160),
      titleEs: (item.titleEs || '').trim().slice(0, 160),
      titleEu: (item.titleEu || '').trim().slice(0, 160),
      dateLabel: item.dateLabel.trim().slice(0, 40),
      imageUrl: coverUrl,
      images,
      showInAbout: Boolean(item.showInAbout),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminCreatePublicDocument(
  pubDoc: Omit<PublicDocument, 'id' | 'createdAt' | 'updatedAt'>,
) {
  const id = `doc-${Date.now()}`;
  const path = `publicDocuments/${id}`;
  try {
    await setDoc(doc(db, 'publicDocuments', id), {
      titleKa: pubDoc.titleKa.trim().slice(0, 160),
      titleEs: (pubDoc.titleEs || '').trim().slice(0, 160),
      titleEu: (pubDoc.titleEu || '').trim().slice(0, 160),
      descriptionKa: (pubDoc.descriptionKa || '').trim().slice(0, 1500),
      descriptionEs: (pubDoc.descriptionEs || '').trim().slice(0, 1500),
      descriptionEu: (pubDoc.descriptionEu || '').trim().slice(0, 1500),
      docType: pubDoc.docType,
      dateLabel: pubDoc.dateLabel.trim().slice(0, 60),
      documentUrl: pubDoc.documentUrl.trim().slice(0, 500),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminCreatePartner(partner: Omit<Partner, 'id' | 'createdAt' | 'updatedAt'>) {
  const id = `partner-${Date.now()}`;
  const path = `partners/${id}`;
  try {
    await setDoc(doc(db, 'partners', id), {
      ...partner,
      nameKa: partner.nameKa.trim().slice(0, 160),
      nameEs: (partner.nameEs || '').trim().slice(0, 160),
      nameEu: (partner.nameEu || '').trim().slice(0, 160),
      descriptionKa: partner.descriptionKa.trim().slice(0, 5000),
      descriptionEs: (partner.descriptionEs || '').trim().slice(0, 5000),
      descriptionEu: (partner.descriptionEu || '').trim().slice(0, 5000),
      category: partner.category.trim().slice(0, 60),
      websiteUrl: (partner.websiteUrl || '').trim().slice(0, 300),
      isPublished: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminUpdateBook(
  id: string,
  book: Partial<Omit<Book, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `books/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (book.titleKa !== undefined) payload.titleKa = book.titleKa.trim().slice(0, 160);
    if (book.titleEs !== undefined) payload.titleEs = book.titleEs.trim().slice(0, 160);
    if (book.titleEu !== undefined) payload.titleEu = book.titleEu.trim().slice(0, 160);
    if (book.author !== undefined) payload.author = book.author.trim().slice(0, 120);
    if (book.ageGroup !== undefined) payload.ageGroup = book.ageGroup.trim().slice(0, 40);
    if (book.category !== undefined) payload.category = book.category.trim().slice(0, 60);
    if (book.descriptionKa !== undefined) payload.descriptionKa = book.descriptionKa.trim().slice(0, 2500);
    if (book.descriptionEs !== undefined) payload.descriptionEs = book.descriptionEs.trim().slice(0, 2500);
    if (book.descriptionEu !== undefined) payload.descriptionEu = book.descriptionEu.trim().slice(0, 2500);
    if (book.totalCopies !== undefined) payload.totalCopies = book.totalCopies;
    if (book.availableCopies !== undefined) payload.availableCopies = book.availableCopies;
    if (book.status !== undefined) payload.status = book.status;
    if (book.imageUrl !== undefined) payload.imageUrl = book.imageUrl.trim().slice(0, 500);
    await updateDoc(doc(db, 'books', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateEvent(
  id: string,
  event: Partial<Omit<SchoolEvent, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `events/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (event.titleKa !== undefined) payload.titleKa = event.titleKa.trim().slice(0, 160);
    if (event.titleEs !== undefined) payload.titleEs = event.titleEs.trim().slice(0, 160);
    if (event.titleEu !== undefined) payload.titleEu = event.titleEu.trim().slice(0, 160);
    if (event.descriptionKa !== undefined) payload.descriptionKa = event.descriptionKa.trim().slice(0, 15000);
    if (event.descriptionEs !== undefined) payload.descriptionEs = event.descriptionEs.trim().slice(0, 15000);
    if (event.descriptionEu !== undefined) payload.descriptionEu = event.descriptionEu.trim().slice(0, 15000);
    if (event.eventType !== undefined) payload.eventType = event.eventType;
    if (event.dateLabel !== undefined) payload.dateLabel = event.dateLabel.trim().slice(0, 60);
    if (event.location !== undefined) payload.location = event.location.trim().slice(0, 120);
    if (event.imageUrl !== undefined) payload.imageUrl = event.imageUrl.trim().slice(0, 500);
    await updateDoc(doc(db, 'events', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateBlogPost(
  id: string,
  post: Partial<Omit<BlogPost, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `blogPosts/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (post.titleKa !== undefined) payload.titleKa = post.titleKa.trim().slice(0, 180);
    if (post.titleEs !== undefined) payload.titleEs = post.titleEs.trim().slice(0, 180);
    if (post.titleEu !== undefined) payload.titleEu = post.titleEu.trim().slice(0, 180);
    if (post.excerptKa !== undefined) payload.excerptKa = post.excerptKa.trim().slice(0, 1000);
    if (post.excerptEs !== undefined) payload.excerptEs = post.excerptEs.trim().slice(0, 1000);
    if (post.excerptEu !== undefined) payload.excerptEu = post.excerptEu.trim().slice(0, 1000);
    if (post.contentKa !== undefined) payload.contentKa = post.contentKa.trim().slice(0, 15000);
    if (post.contentEs !== undefined) payload.contentEs = post.contentEs.trim().slice(0, 15000);
    if (post.contentEu !== undefined) payload.contentEu = post.contentEu.trim().slice(0, 15000);
    if (post.author !== undefined) payload.author = post.author.trim().slice(0, 100);
    if (post.publishedDate !== undefined) payload.publishedDate = post.publishedDate.trim().slice(0, 40);
    if (post.imageUrl !== undefined) payload.imageUrl = post.imageUrl.trim().slice(0, 500);
    await updateDoc(doc(db, 'blogPosts', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateMaterial(
  id: string,
  mat: Partial<Omit<ElectronicMaterial, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `eMaterials/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (mat.titleKa !== undefined) payload.titleKa = mat.titleKa.trim().slice(0, 160);
    if (mat.titleEs !== undefined) payload.titleEs = mat.titleEs.trim().slice(0, 160);
    if (mat.titleEu !== undefined) payload.titleEu = mat.titleEu.trim().slice(0, 160);
    if (mat.descriptionKa !== undefined) payload.descriptionKa = mat.descriptionKa.trim().slice(0, 2000);
    if (mat.descriptionEs !== undefined) payload.descriptionEs = mat.descriptionEs.trim().slice(0, 2000);
    if (mat.descriptionEu !== undefined) payload.descriptionEu = mat.descriptionEu.trim().slice(0, 2000);
    if (mat.subject !== undefined) payload.subject = mat.subject;
    if (mat.format !== undefined) payload.format = mat.format;
    if (mat.ageGroup !== undefined) payload.ageGroup = mat.ageGroup.trim().slice(0, 40);
    if (mat.resourceUrl !== undefined) payload.resourceUrl = mat.resourceUrl.trim().slice(0, 500);
    await updateDoc(doc(db, 'eMaterials', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateGalleryItem(
  id: string,
  item: Partial<Omit<GalleryItem, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `galleryItems/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (item.titleKa !== undefined) payload.titleKa = item.titleKa.trim().slice(0, 160);
    if (item.titleEs !== undefined) payload.titleEs = item.titleEs.trim().slice(0, 160);
    if (item.titleEu !== undefined) payload.titleEu = item.titleEu.trim().slice(0, 160);
    if (item.category !== undefined) payload.category = item.category;
    if (item.dateLabel !== undefined) payload.dateLabel = item.dateLabel.trim().slice(0, 40);
    if (item.images !== undefined) {
      const normalized = normalizeGalleryImagesList(item.imageUrl || '', item.images);
      payload.images = normalized;
      if (normalized[0]) {
        payload.imageUrl = normalized[0];
      } else if (item.imageUrl !== undefined) {
        payload.imageUrl = item.imageUrl.trim().slice(0, 500);
      }
    } else if (item.imageUrl !== undefined) {
      payload.imageUrl = item.imageUrl.trim().slice(0, 500);
    }
    if (item.showInAbout !== undefined) {
      payload.showInAbout = Boolean(item.showInAbout);
    }
    await updateDoc(doc(db, 'galleryItems', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdatePublicDocument(
  id: string,
  pubDoc: Partial<Omit<PublicDocument, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `publicDocuments/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (pubDoc.titleKa !== undefined) payload.titleKa = pubDoc.titleKa.trim().slice(0, 160);
    if (pubDoc.titleEs !== undefined) payload.titleEs = pubDoc.titleEs.trim().slice(0, 160);
    if (pubDoc.titleEu !== undefined) payload.titleEu = pubDoc.titleEu.trim().slice(0, 160);
    if (pubDoc.descriptionKa !== undefined) payload.descriptionKa = pubDoc.descriptionKa.trim().slice(0, 1500);
    if (pubDoc.descriptionEs !== undefined) payload.descriptionEs = pubDoc.descriptionEs.trim().slice(0, 1500);
    if (pubDoc.descriptionEu !== undefined) payload.descriptionEu = pubDoc.descriptionEu.trim().slice(0, 1500);
    if (pubDoc.docType !== undefined) payload.docType = pubDoc.docType;
    if (pubDoc.dateLabel !== undefined) payload.dateLabel = pubDoc.dateLabel.trim().slice(0, 60);
    if (pubDoc.documentUrl !== undefined) payload.documentUrl = pubDoc.documentUrl.trim().slice(0, 500);
    await updateDoc(doc(db, 'publicDocuments', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdatePartner(
  id: string,
  partner: Partial<Omit<Partner, 'id' | 'createdAt' | 'updatedAt'>>,
) {
  const path = `partners/${id}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (partner.nameKa !== undefined) payload.nameKa = partner.nameKa.trim().slice(0, 160);
    if (partner.nameEs !== undefined) payload.nameEs = partner.nameEs.trim().slice(0, 160);
    if (partner.nameEu !== undefined) payload.nameEu = partner.nameEu.trim().slice(0, 160);
    if (partner.descriptionKa !== undefined) payload.descriptionKa = partner.descriptionKa.trim().slice(0, 5000);
    if (partner.descriptionEs !== undefined) payload.descriptionEs = partner.descriptionEs.trim().slice(0, 5000);
    if (partner.descriptionEu !== undefined) payload.descriptionEu = partner.descriptionEu.trim().slice(0, 5000);
    if (partner.category !== undefined) payload.category = partner.category.trim().slice(0, 60);
    if (partner.websiteUrl !== undefined) payload.websiteUrl = partner.websiteUrl.trim().slice(0, 300);
    await updateDoc(doc(db, 'partners', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteDoc(collectionName: string, id: string) {
  const path = `${collectionName}/${id}`;
  try {
    await deleteDoc(doc(db, collectionName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

