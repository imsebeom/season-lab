// 오래된 브라우저에서는 모듈이 아예 실행되지 않으므로, 옛 문법으로 까닭을 알린다.
if (!(window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports("importmap"))) {
  document.addEventListener("DOMContentLoaded", function () {
    var p = document.createElement("p");
    p.className = "old";
    p.textContent = "이 브라우저는 오래되어 3D 실험을 열 수 없습니다. 아이패드는 iPadOS 16.4 이상, 크롬북과 안드로이드 태블릿은 최신 크롬으로 업데이트한 뒤 다시 열어 주세요.";
    document.body.insertBefore(p, document.body.firstChild);
  });
}
