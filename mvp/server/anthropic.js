// 서버 함수가 쓰는 Anthropic SDK 자리. 키가 있으면 진짜 Claude를, 없으면 준비된 예시 답을 쓴다.
import Real from '@anthropic-ai/sdk';

import Example from '../../demo/src/anthropic';
import { EXAMPLE_KEY } from './functions';

export default class Anthropic {
  static APIError = Real.APIError;
  constructor(options) {
    return options.apiKey === EXAMPLE_KEY ? new Example() : new Real(options);
  }
}
