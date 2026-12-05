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
  prismaGlobal: ReturnType<typeof prismaClientSingleton> | undefined;
} & typeof global;

const getPrismaClient = () => {
  if (!globalThis.prismaGlobal) {
    globalThis.prismaGlobal = prismaClientSingleton();
  }
  return globalThis.prismaGlobal;
};

// Lazy proxy so importing `@/lib/prisma` during `next build` does not throw on
// missing DATABASE_URL or eagerly open a MariaDB pool at module evaluation time.
const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (prop === "then") return undefined;
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

export default prisma
