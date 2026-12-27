/** 차시 목록. 첫 화면과 차시 사이의 이동이 함께 쓴다. */
export const LESSONS = [
  { id: "story", span: "1차시", title: "마을의 사계절 살펴보기", ask: "계절이 바뀌면 마을에서 무엇이 달라질까요?" },
  { id: "measure", span: "2차시", title: "태양 고도 재기", ask: "태양이 얼마나 높이 떠 있는지 어떻게 잴까요?" },
  { id: "day", span: "3~4차시", title: "하루 동안의 태양 고도, 그림자, 기온", ask: "하루 중 기온이 가장 높은 때는 언제일까요?" },
  { id: "path", span: "5~6차시", title: "계절별 남중 고도와 낮의 길이", ask: "여름과 겨울에 태양이 지나가는 길은 어떻게 다를까요?" },
  { id: "energy", span: "7차시", title: "계절에 따라 기온이 다른 까닭", ask: "같은 햇빛인데 여름에 더 뜨거운 까닭은 무엇일까요?" },
  { id: "cause", span: "8~9차시", title: "계절 변화의 원인 찾기", ask: "자전축이 곧게 서 있다면 계절이 생길까요?" },
  { id: "festival", span: "10~11차시", title: "계절 축제 준비하기", ask: "계절의 특징을 살린 축제를 어떻게 꾸밀까요?" },
  { id: "solar", span: "12~13차시", title: "태양광 발전기와 단원 정리", ask: "전기를 가장 많이 만들려면 판을 어떻게 놓을까요?" },
  { id: "hanok", span: "예비 차시", title: "한옥의 과학", ask: "한옥의 처마는 왜 지붕 밖으로 길게 나와 있을까요?" },
];

export const lessonUrl = (id, fromHome = false) => (fromHome ? `lessons/${id}.html` : `${id}.html`);
