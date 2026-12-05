import { PrismaClient } from '@prisma/client'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'

function getValidatedDatabaseUrl(): string {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not defined in environment variables");
  }

  try {
    const parsedUrl = new URL(connectionString);
    const isLocal =
      parsedUrl.hostname === "localhost" ||
      parsedUrl.hostname === "127.0.0.1" ||
      parsedUrl.hostname === "mysql" ||
      parsedUrl.hostname === "host.docker.internal" ||
      parsedUrl.hostname === "db";

    if (isLocal) {
      if (!parsedUrl.searchParams.has("allowPublicKeyRetrieval")) {
        parsedUrl.searchParams.set("allowPublicKeyRetrieval", "true");
      }
    } else {
      // MariaDB connector requires ssl=true for TLS; sslmode is ignored
      if (!parsedUrl.searchParams.has("ssl")) {
        parsedUrl.searchParams.set("ssl", "true");
      }
    }

    return parsedUrl.toString();
  } catch {
    return connectionString;
  }
}

const prismaClientSingleton = () => {
  const validatedUrl = getValidatedDatabaseUrl();
  const adapter = new PrismaMariaDb(validatedUrl);
  return new PrismaClient({ adapter });
}

declare const globalThis: {
  prismaGlobal: ReturnType<typeof prismaClientSingleton>;
} & typeof global;

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton()

export default prisma

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma
}
