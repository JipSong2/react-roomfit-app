// src/components/common/NumberField.tsx
// 주요 기능: 정수를 입력하는 필드 (숫자 키패드 힌트 + 단위 표시)
// 적용 개념: 컴포넌트 합성(TextField를 감싸서 숫자 입력용 설정만 추가)
// 상호작용 연계: 방 가로·세로, 가구 크기·가격, 예산 입력에 사용. 값은 문자열로 주고받고,
//               숫자로 바꾸는 일과 범위 검사는 부모가 util/parse.ts의 parseInteger로 함
//               (입력 도중의 빈 값이나 '-' 같은 중간 상태를 그대로 보여줄 수 있도록 문자열로 관리)

import TextField from './TextField';
import type { TextFieldProps } from './TextField';

const NumberField: React.FC<Omit<TextFieldProps, 'inputMode'>> = props => (
    <TextField {...props} inputMode="numeric" />
);

export default NumberField;
