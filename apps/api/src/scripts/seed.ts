import { connectDb } from '../db/client'
import { seedContent } from '../content/seed'

const url = process.env.DATABASE_URL

if (!url) {
  console.error('DATABASE_URL is not set')
  process.exit(1)
}

try {
  const db = await connectDb(url)
  console.log(await seedContent(db))
  process.exit(0)
} catch (error) {
  console.error('Seed failed:', error instanceof Error ? error.message : 'unknown error')
  process.exit(1)
}
