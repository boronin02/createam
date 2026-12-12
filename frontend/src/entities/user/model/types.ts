export type CurrentUser = {
  id_investor: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  middle_name: string | null;
  phone: string | null;
  inn: string | null;
};

export type LoginDto = {
  username: string;
  password: string;
};

export type RegisterDto = {
  username: string;
  password: string;
  email: string;
  firstName: string;
  lastName: string;
};

export type AuthResponse = {
  token: string;
};
