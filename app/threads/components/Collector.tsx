"use client";

export default function Collector() {
  return (
    <div className="bg-[#141414] border border-[#1e1e1e] rounded-xl p-6 text-center space-y-4">
      <div className="text-4xl">🧩</div>
      <h2 className="text-lg font-bold text-white">Chrome 확장프로그램 필요</h2>
      <p className="text-sm text-gray-400 leading-relaxed">
        Threads 콘텐츠 수집은 Chrome 확장프로그램을 통해 동작합니다.
        <br />
        확장프로그램을 설치한 후, Threads 프로필 페이지에서
        <br />
        팝업 버튼을 클릭하여 수집을 시작하세요.
      </p>
      <div className="bg-[#0a0a0a] border border-[#1e1e1e] rounded-lg p-4 text-left space-y-2 text-xs text-gray-500">
        <p><span className="text-[#667eea] font-bold">1.</span> <code className="text-gray-300">extension/</code> 폴더를 Chrome에 로드</p>
        <p><span className="text-[#667eea] font-bold">2.</span> <code className="text-gray-300">chrome://extensions</code> → 개발자 모드 → 압축해제된 확장 프로그램 로드</p>
        <p><span className="text-[#667eea] font-bold">3.</span> Threads 프로필 페이지 방문 후 확장프로그램 아이콘 클릭</p>
        <p><span className="text-[#667eea] font-bold">4.</span> 스크롤 횟수 설정 후 수집 시작</p>
        <p><span className="text-[#667eea] font-bold">5.</span> CSV / JSON / HTML / ZIP 다운로드</p>
      </div>
    </div>
  );
}
