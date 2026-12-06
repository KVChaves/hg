// Extintor: um tanque fixo ao lado do cilindro de nitro, aberto segurando a tecla F (o jogador) ou quando o bot decide.
// Enquanto o jato sai, o fogo apaga na hora e a vida volta aos poucos. O tanque padrão dura EXTINGUISHER_TIME segundos
// de jato e, inteiro, devolve EXTINGUISHER_LIFE da vida total; a melhoria aumenta o tanque (`extinguisherCapacity`),
// então dura mais e cura mais. O tanque larga cheio; o NPC da estrada e os abates repõem (roadsideHelp.js, killReward.js).
// Com a vida cheia e sem fogo o jato não abre, para não gastar à toa.

export const EXTINGUISHER_TIME = 1.5;                // segundos de jato do tanque padrão
export const EXTINGUISHER_LIFE = 0.25;               // fração da vida total que o tanque padrão inteiro devolve
const PUFF_EVERY = 0.3;                              // espuma e aviso aos outros navegadores saem em pulsos
const SOUND_EVERY = 1.5;                             // o som do jato (cerca de 1,8 s) repete enquanto ele não fecha

// O quanto o piloto está servido de extintor (1 = não precisa): a vida que tem mais a que o tanque ainda devolve.
export const extinguisherLevel = (racer, life) => Math.min(1, life + EXTINGUISHER_LIFE * racer.extinguisher * racer.extinguisherCapacity);

// `amount` em tanques padrão; a parte que não cabe se perde.
export function refillExtinguisher(racer, amount) {
  racer.extinguisher = Math.min(1, racer.extinguisher + amount / racer.extinguisherCapacity);
}

// Um quadro de extintor para `racer` (o carro do jogador ou um bot: os dois guardam `extinguisher`, `extinguisherCapacity` e
// `effects`). `life()` dá a vida atual de 0 a 1; `heal(fração)` devolve vida; `onPuff(sound)` mostra a espuma (e toca o som
// quando `sound`). Devolve se o jato saiu.
export function sprayExtinguisher(racer, dt, wants, { life, heal, onPuff }) {
  const open = wants && dt > 0 && racer.extinguisher > 0 && racer.effects.emp <= 0 && (racer.effects.burning > 0 || life() < 1);
  if (!open) {
    racer.spraying = false;
    return false;
  }
  if (!racer.spraying) racer.puffIn = racer.soundIn = 0;   // o primeiro pulso (com som) sai junto com o jato
  racer.spraying = true;
  const used = Math.min(racer.extinguisher, dt / (EXTINGUISHER_TIME * racer.extinguisherCapacity));
  racer.extinguisher -= used;
  racer.effects.burning = 0;
  heal(used * racer.extinguisherCapacity * EXTINGUISHER_LIFE);
  racer.puffIn -= dt;
  racer.soundIn -= dt;
  if (racer.puffIn <= 0) {
    const sound = racer.soundIn <= 0;
    racer.puffIn = PUFF_EVERY;
    if (sound) racer.soundIn = SOUND_EVERY;
    onPuff(sound);
  }
  return true;
}
