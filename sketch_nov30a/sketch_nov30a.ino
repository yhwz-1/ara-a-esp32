#include <Wire.h>
#include <Adafruit_PWMServoDriver.h>

Adafruit_PWMServoDriver pca = Adafruit_PWMServoDriver(0x40);

#define SERVOMIN  150
#define SERVOMAX  600
#define SERVO_FREQ 50

// Mapa de puertos:
// 7,8,9     = Trasera Izquierda (Coxa, Femur, Tibia)
// 10,11,12  = Delantera Izquierda (Coxa, Femur, Tibia)
// 13,14,15  = Delantera Derecha (Coxa, Femur, Tibia)

int posActual[16];
bool activo[16];
int ultimoPuerto = 15;
const int PASO_AJUSTE = 5; // Grados que sube o baja con cada '+' o '-'

void apagarServos() {
  for (uint8_t p = 7; p <= 15; p++) {
    pca.setPWM(p, 0, 4096); // 4096 = Full OFF en PCA9685
    activo[p] = false;
  }
  Serial.println("=== TODOS LOS SERVOS QUIETOS / LIBERADOS (PWM OFF) ===");
}

void moverSuave(uint8_t puerto, int destino) {
  if (puerto < 7 || puerto > 15) {
    Serial.println("Puerto fuera de rango (usa del 7 al 15).");
    return;
  }

  destino = constrain(destino, 0, 100);
  int inicio = posActual[puerto];
  activo[puerto] = true;
  ultimoPuerto = puerto;

  if (inicio == destino) {
    pca.setPWM(puerto, 0, map(destino, 0, 180, SERVOMIN, SERVOMAX));
  } else {
    int paso = (destino > inicio) ? 1 : -1;
    for (int g = inicio; g != destino; g += paso) {
      pca.setPWM(puerto, 0, map(g, 0, 180, SERVOMIN, SERVOMAX));
      int restante = abs(destino - g);
      delay((restante < 10) ? 18 : 7);
    }
    pca.setPWM(puerto, 0, map(destino, 0, 180, SERVOMIN, SERVOMAX));
    posActual[puerto] = destino;
  }

  Serial.print("Puerto ");
  Serial.print(puerto);
  Serial.print(" -> ");
  Serial.print(destino);
  Serial.println("°");
}

void mostrarTabla() {
  Serial.println("\n--- ESTADO ACTUAL (PUERTOS 7 AL 15) ---");
  for (uint8_t p = 7; p <= 15; p++) {
    Serial.print("Puerto ");
    Serial.print(p);
    Serial.print(": ");
    if (activo[p]) {
      Serial.print(posActual[p]);
      Serial.println("° (ACTIVO)");
    } else {
      Serial.println("OFF (quieto)");
    }
  }
  Serial.println("---------------------------------------\n");
}

void setup() {
  Serial.begin(115200);
  Wire.begin(21, 22);
  pca.begin();
  pca.setOscillatorFrequency(27000000);
  pca.setPWMFreq(SERVO_FREQ);
  delay(10);

  for (uint8_t p = 7; p <= 15; p++) {
    posActual[p] = 50;
    activo[p] = false;
  }
  apagarServos();

  Serial.println("=== MODO MANUAL CON AJUSTE + Y - ===");
  Serial.println("Comandos:");
  Serial.println("  15 muevete  -> Selecciona y mueve el puerto 15");
  Serial.println("  15,40       -> Selecciona el puerto 15 y lo lleva a 40°");
  Serial.println("  + / -       -> Sube o baja 5° el ultimo puerto (puedes poner ++ o --)");
  Serial.println("  off         -> Apaga todos los servos");
  Serial.println("  ver         -> Muestra el estado de cada puerto");
}

void loop() {
  if (Serial.available() > 0) {
    String entrada = Serial.readStringUntil('\n');
    entrada.trim();
    entrada.toLowerCase();

    if (entrada.length() == 0) return;

    if (entrada == "off") {
      apagarServos();
      return;
    }
    if (entrada == "ver") {
      mostrarTabla();
      return;
    }

    // Detecta si solo escribiste signos '+' (ej: "+", "++", "+++")
    bool soloMas = true;
    for (unsigned int i = 0; i < entrada.length(); i++) {
      if (entrada.charAt(i) != '+') {
        soloMas = false;
        break;
      }
    }
    if (soloMas) {
      int incremento = entrada.length() * PASO_AJUSTE;
      moverSuave(ultimoPuerto, posActual[ultimoPuerto] + incremento);
      return;
    }

    // Detecta si solo escribiste signos '-' (ej: "-", "--", "---")
    bool soloMenos = true;
    for (unsigned int i = 0; i < entrada.length(); i++) {
      if (entrada.charAt(i) != '-') {
        soloMenos = false;
        break;
      }
    }
    if (soloMenos) {
      int decremento = entrada.length() * PASO_AJUSTE;
      moverSuave(ultimoPuerto, posActual[ultimoPuerto] - decremento);
      return;
    }

    // Limpia palabras opcionales como "puerto" o "muevete"
    entrada.replace("puerto", "");
    entrada.replace("muevete", "");
    entrada.replace(",", " ");
    entrada.trim();

    int espacio = entrada.indexOf(' ');
    if (espacio == -1) {
      int p = entrada.toInt();
      int destino = (posActual[p] < 50) ? 80 : 20;
      moverSuave(p, destino);
    } else {
      int p = entrada.substring(0, espacio).toInt();
      String resto = entrada.substring(espacio + 1);
      resto.trim();
      int g = resto.toInt();
      moverSuave(p, g);
    }
  }
}   