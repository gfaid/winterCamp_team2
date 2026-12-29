// EXPO_PUBLIC_ 값은 앱에 그대로 들어간다. 비밀키를 넣지 않는다.
export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  demoMode: process.env.EXPO_PUBLIC_DEMO_MODE === 'true',
};

export const isConfigured = env.supabaseUrl !== '' && env.supabaseAnonKey !== '';
