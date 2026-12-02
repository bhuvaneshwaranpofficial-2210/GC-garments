import 'dotenv/config';

const rawUri =
  process.env.MONGODB_URI ||
  'mongodb+srv://boganbhuvanesh2213_db_user:<db_password>@cluster0.2hlq3mi.mongodb.net/';
const dbPassword = process.env.DB_PASSWORD || '';

export const mongoUri = dbPassword
  ? rawUri.replace('<db_password>', encodeURIComponent(dbPassword))
  : rawUri;
