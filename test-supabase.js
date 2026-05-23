import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    console.error('Missing Supabase environment variables');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testConnection() {
    console.log('Fetching users from Supabase...');
    const { data, error } = await supabase.from('users').select('*');

    if (error) {
        console.error('Failed to fetch users:');
        console.error(JSON.stringify(error, null, 2));
        process.exit(1);
    }

    console.log('Users found:');
    console.table(data);
}

testConnection();
