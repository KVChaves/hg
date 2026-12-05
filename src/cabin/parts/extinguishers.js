// Tanques do extintor. `palette` é a cor original (do escuro ao claro); `style` escolhe o grafismo pintado sobre o tanque
// (cabin/extinguisherTank.js).
export const EXTINGUISHERS = {
  standard: { name: 'Classico', palette: [0x3a0604, 0x6a0c08, 0x9c1610, 0xc8261a, 0xe84a34], style: 'label' },
  industrial: { name: 'Industrial', palette: [0x4a3804, 0x8a6a08, 0xc09a10, 0xe0bc20, 0xf4d850], style: 'hazard' },
  tactical: { name: 'Tatico', palette: [0x0e100c, 0x1a1e16, 0x262c20, 0x343c2c, 0x4a5440], style: 'stripe' },
  chrome: { name: 'Cromado', palette: [0x34363c, 0x5a5e66, 0x868c94, 0xb0b6be, 0xe0e4ea], style: 'bands' },
  frost: { name: 'Gelo', palette: [0x0a1a2e, 0x123056, 0x1e4c84, 0x3a74b4, 0x78a8e0], style: 'frost' },
};
