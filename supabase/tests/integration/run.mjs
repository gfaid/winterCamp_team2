// 로컬 Supabase의 주소와 키를 읽어 통합 테스트를 실행한다.
import { execFileSync, spawnSync } from 'node:child_process';

const status = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }),
);
const result = spawnSync(
  'deno',
  ['test', '--config', 'supabase/functions/deno.json', '--allow-env', '--allow-net', 'supabase/tests/integration/'],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      SUPABASE_URL: status.API_URL,
      SUPABASE_ANON_KEY: status.ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
    },
  },
);
process.exit(result.status ?? 1);
