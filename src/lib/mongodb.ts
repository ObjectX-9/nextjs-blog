import { MongoClient, Db } from "mongodb";

const uri = process.env.MONGODB_URI || "";
if (!uri) {
  throw new Error("Please add your MongoDB URI to .env.local");
}

const globalWithMongo = globalThis as typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>;
};

function getClient(): Promise<MongoClient> {
  if (globalWithMongo._mongoClientPromise) return globalWithMongo._mongoClientPromise;

  const client = new MongoClient(uri);
  const pending: Promise<MongoClient> = client.connect().catch((error) => {
    if (globalWithMongo._mongoClientPromise === pending) {
      globalWithMongo._mongoClientPromise = undefined;
    }
    throw error;
  });
  globalWithMongo._mongoClientPromise = pending;
  return pending;
}

// Helper function to get database instance
export async function getDb(): Promise<Db> {
  const client = await getClient();
  return client.db();
}

// Helper function to check database connection
export async function checkConnection(): Promise<boolean> {
  try {
    const client = await getClient();
    await client.db().command({ ping: 1 });
    console.log("Successfully connected to MongoDB.");
    return true;
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
    return false;
  }
}
