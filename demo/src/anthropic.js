// 서버 함수가 쓰는 Anthropic SDK 자리. 실제로 AI를 부르지 않고 준비된 답을 돌려준다.
import { answer } from './scenario';

export default class DemoAnthropic {
  static APIError = class extends Error {};
  beta = {
    messages: {
      create: async (request) => ({
        stop_reason: 'end_turn',
        content: [{ type: 'text', text: JSON.stringify(await answer(request)) }],
      }),
    },
  };
}
export const betaZodOutputFormat = () => ({ type: 'json_schema' });
