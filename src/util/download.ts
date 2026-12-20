// src/util/download.ts
// 주요 기능: 브라우저에서 파일 내려받기 (Blob을 만들어 임시 링크를 눌러 저장), 텍스트 파일 편의 함수(엑셀용 UTF-8 BOM 선택)
// 적용 개념: Blob, URL.createObjectURL / revokeObjectURL, 임시 <a download> 링크
// 상호작용 연계: 결과 화면의 'CSV 저장'(7단계)이 사용하고, JSON·PNG 내보내기(8단계)도 downloadBlob을 재사용함. 파일 이름은 util/fileName.ts가 만듦.

const BOM = '\uFEFF'; // 엑셀이 UTF-8 한글을 깨지 않고 읽게 하는 표시 (domain/quoteExport.ts는 BOM 없이 문자열만 만듦)

// 사용 예시: downloadBlob('내 방_견적.csv', new Blob(['...'], { type: 'text/csv' }))
export const downloadBlob = (filename: string, blob: Blob): void => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    // 다운로드가 시작될 시간을 준 뒤 임시 주소를 해제 (메모리 정리)
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const downloadTextFile = (filename: string, content: string, mimeType: string, withBom = false): void => {
    downloadBlob(filename, new Blob([withBom ? BOM + content : content], { type: mimeType }));
};
