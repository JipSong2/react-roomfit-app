// src/components/scene/exportRoomPng.tsx
// 주요 기능: 방 문서를 PNG 이미지 파일로 내려받기 - ExportSvg를 문자열로 만들고(renderToStaticMarkup) PNG로 바꿔 '<방이름>_YYYYMMDD.png'로 저장 (FR-SAV-05)
// 적용 개념: 서버 렌더링 API(renderToStaticMarkup)를 브라우저에서 문자열 생성에 사용, 비동기 처리
// 상호작용 연계: 에디터 도구 모음의 'PNG 저장'과 결과 화면의 'PNG 저장'이 호출함. 실패하면 예외를 던지므로 부르는 쪽이 토스트로 안내함. (설계서 12.4)
//               JSX를 쓰므로 util/이 아니라 scene/ 폴더에 둠.

import { renderToStaticMarkup } from 'react-dom/server';
import type { RoomDocument } from '../../types/domain';
import { computeExportLayout } from '../../domain/exportLayout';
import { downloadBlob } from '../../util/download';
import { formatDateStamp, makeFileName } from '../../util/fileName';
import { svgToPngBlob } from '../../util/svgToPng';
import ExportSvg from './ExportSvg';

// 사용 예시: await exportRoomPng(doc, new Date())  // 날짜는 호출하는 쪽에서 넘김
export const exportRoomPng = async (doc: RoomDocument, now: Date): Promise<void> => {
    const layout = computeExportLayout(doc.room);
    const markup = renderToStaticMarkup(<ExportSvg doc={doc} />);
    const blob = await svgToPngBlob(markup, layout.canvasWidth, layout.canvasHeight);
    downloadBlob(makeFileName(doc.name, formatDateStamp(now), 'png'), blob);
};
