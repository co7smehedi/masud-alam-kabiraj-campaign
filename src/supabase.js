import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// env না থাকলে সাইট ডিফল্ট তথ্য দিয়ে চলবে; অ্যাডমিন/ডেটাবেস ফিচার বন্ধ থাকবে।
export const supabase = url && anonKey ? createClient(url, anonKey) : null
export const supabaseReady = Boolean(supabase)
