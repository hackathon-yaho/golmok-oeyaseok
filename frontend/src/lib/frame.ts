/**
 * 데모 화면(`/demo`) 안에 든 창인지. 그때는 장면을 바깥에서 옮기므로 시연 띠를 감추고 서비스 화면만 보인다.
 * 창의 이름은 안에서 화면을 옮겨도 그대로다. 배포본에서는 늘 거짓이다.
 */
export const isFramed = import.meta.env.MODE === 'mock' && window.name.startsWith('golmok-')
