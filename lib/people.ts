// Shapes returned by GET /api/people (public) and GET /api/admin/people (staff).

export type PhotoFields = { photoKey: string | null; photoUrl: string | null };

export type Leader = PhotoFields & {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  description: string | null;
};

export type Ministry = PhotoFields & {
  id: string;
  name: string;
  leaders: Leader[];
};

export type Family = PhotoFields & {
  id: string;
  name: string;
};

export type Pastor = PhotoFields & {
  name: string;
  title: string | null;
  bio: string | null;
};

export type PeopleData = {
  pastor: Pastor | null;
  ministries: Ministry[];
  families: Family[];
  directoryVisible: boolean;
};
