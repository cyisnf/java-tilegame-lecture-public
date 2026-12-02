import javafx.application.Application;
import javafx.scene.Scene;
import javafx.stage.Stage;
import javafx.scene.Group;
import javafx.scene.paint.Color;

import javafx.scene.canvas.Canvas;
import javafx.scene.canvas.GraphicsContext;

import javafx.animation.AnimationTimer;

import javafx.scene.image.Image;
import javafx.scene.image.ImageView;
import javafx.scene.shape.Rectangle;
import javafx.scene.shape.Line;
import javafx.scene.text.Text;
import javafx.scene.text.Font;

import javafx.scene.input.KeyEvent;
import javafx.scene.input.KeyCode;



public class TileBasedGameAnimation4 extends Application {
  private int initialSceneWidth = 400;
  private int initialSceneHeight = 400;

  private MapAndChars mapAndChars;

  @Override
  public void start(Stage st) throws Exception {
    Group root = new Group();
    
    Scene scene = new Scene(root, initialSceneWidth, initialSceneHeight, Color.rgb(0,0,0));
    st.setTitle("Tile-based Game4");
    st.setScene(scene);
    st.show();

    scene.setOnKeyPressed(this::keyPressed);
    
    mapAndChars = new MapAndChars(root);
    
    mapAndChars.drawScreen(30, 0);
    
    // フレームごとの処理を定義（通常は1秒間に約60回呼ばれる）
    AnimationTimer timer = new AnimationTimer() {
      long startTime = 0;
      long previousTime = 0; // 1つ前のフレームの時刻（ナノ秒）
      @Override
      public void handle(long t) { // tはフレームの時刻（ナノ秒）を表す（時間に応じた処理を定義するなら使う）
        if (startTime == 0) {
          startTime = t;
        }
        double dt = (previousTime == 0) ? 0 : (t - previousTime) / 1000000000.0; // 経過時間（秒）
        previousTime = t;
        mapAndChars.drawScreen(30 - (int) ((t - startTime) / 1000000000), dt);
      }
    };

    timer.start();
  }

  public static void main(String[] a) {
    launch(a);
  }

  public void keyPressed(KeyEvent e) {
    KeyCode key = e.getCode();
    int dir = -1;
    switch ( key ) {
      case LEFT: dir = 2; break;// left
      case RIGHT: dir = 0; break;// right
      case UP: dir = 1; break;// up
      case DOWN: dir = 3; break;// down
    }
    if ( dir >= 0 && !mapAndChars.isBoyMoving() ) mapAndChars.boyMove(dir); // 移動中は入力を受け付けない
  }
}


class MapAndChars {
  // 二次元マップの準備
  private char[][] map;
  private int MX = 6, MY = 6;
  private String[] initialMap = {"T    G",
                                 "BLB BB",
                                 " L    ",
                                 "BLBLB ",
                                 " LML  ",
                                 "BBBBBB"};

  // キャラクタ配置用（彦星）
  private int boyX, boyY;       // 判定に使う位置（マス）
  private double drawX, drawY;  // 表示に使う位置（ピクセル）
  private static final double WALK_SPEED = 160; // 歩く速さ（ピクセル/秒）
  private static final double GRAVITY = 1200;   // 落下の加速度（ピクセル/秒^2）
  private boolean falling = false;  // 落下中はtrue
  private double fallSpeed = 0;     // 落下の速さ（ピクセル/秒）
  private ImageView boyView;
  private double boySize = 39;
  private Line erase1, erase2;

  // キャラクタ配置用（織姫）
  private int girlX, girlY;
  private Image girlImage01, girlImage02;
  private ImageView girlView;
  private int girlMotion;

  // トロフィー
  private Trophy trophy;

  // トロフィを持っているかどうか
  private boolean hasTrophy = false;

  // time
  private boolean gameover=false;
  private Text timeText;

  // コンストラクタ
  MapAndChars(Group root) {
    // マップの周囲を見えない壁で囲む
    map = new char[MY+2][MX+2];
    for (int x = 0; x <= MX+1; x++) {
      map[0][x] = 'B'; 
      map[MY+1][x] = 'B';
    }
    for (int y = 0; y <= MY+1; y++) {
      map[y][0] = 'B'; 
      map[y][MX+1] = 'B';
    }
    // マップデータの読み込み
    for (int y = 1; y <= MY; y++) {
      for (int x = 1; x <= MX; x++) {
        map[y][x] = initialMap[y-1].charAt(x-1);
      }
    }

    drawInitialMapAndChars(root);
  }

  public void drawInitialMapAndChars(Group root) {
    Image image;
    timeText = new Text(55, 50, "Time: 30");
    timeText.setFont(new Font("Serif", 18));
    timeText.setFill(Color.ORANGE);
    root.getChildren().add(timeText);
    erase1 = new Line(0, 0, 0, 0);
    erase2 = new Line(0, 0, 0, 0);
    erase1.setStroke(Color.CYAN);
    erase2.setStroke(Color.CYAN);
    root.getChildren().add(erase1);
    root.getChildren().add(erase2);
    
    for (int y = 1; y <= MY; y++) {
      for (int x = 1; x <= MX; x++) {
        int xx = 40*x+20, yy = 40*y+20;
        switch ( map[y][x] ) {
	  // はしごの描画
          case 'L': Ladder l = new Ladder(xx, yy);
                    root.getChildren().add(l.getParts());
                    break;
	  // ブロックの描画 
          case 'B': Block b = new Block(xx, yy);
                    root.getChildren().add(b.getParts());
                    break;
	  // トロフィーの描画 
          case 'T': trophy = new Trophy(x, y);
                    root.getChildren().add(trophy.getCanvas());
                    trophy.draw();
                    break;
	  // 織姫の描画 
          case 'G': girlImage01 = new Image("./orihime01.gif");
                    girlImage02 = new Image("./orihime02.gif");
                    girlView = new ImageView( girlImage01 );
                    girlX = x;
                    girlY = y;
                    drawGirl();
                    root.getChildren().add(girlView);
                    break;
	  // 彦星の描画 
          case 'M': image = new Image("./hikoboshi.gif");
                    boyView = new ImageView( image );
                    boyX = x;
                    boyY = y;
                    drawX = 40*boyX+31;
                    drawY = 40*boyY+20;
                    drawBoy();
                    root.getChildren().add(boyView);
                    break;
        }
      }
    }
  }

  public void drawScreen(int t, double dt) {
    if ( boySize < -5 ) return;
    updateBoyPosition(dt);
    rotateTrophy();
    drawTrophy();
    drawBoy();
    girlMove();
    displayTime(t);
  }

  public void drawBoy() {
    if ( gameover ) boySize -= 0.25;
    switch ( (int) boySize ) {
    case 39: 
      boyView.setX(drawX);
      boyView.setY(drawY);
      boyView.toFront();
      break;
    case 0:
      boyView.setImage(null);
    case -1:
    case -2:
    case -3:
    case -4:
    case -5:
      int xx = (int) drawX+10, yy = (int) drawY+20;
      erase1.setStartX(xx+boySize);
      erase1.setStartY(yy+boySize);
      erase1.setEndX(xx-boySize);
      erase1.setEndY(yy-boySize);
      erase2.setStartX(xx-boySize);
      erase2.setStartY(yy+boySize);
      erase2.setEndX(xx+boySize);
      erase2.setEndY(yy-boySize);
     break;
    default:
      boyView.setFitHeight(boySize);
      boyView.setFitWidth(boySize/2);
      boyView.setX(drawX+(10-boySize/4));
      boyView.setY(drawY+(20-boySize/2));
    }
  }

  public void boyMove(int dir) {
    if ( gameover ) return; // ゲームオーバー後は操作できない
    int dx = 0, dy = 0;
    switch ( dir ) {
      case 0: dx =  1; break; // right
      case 1: dy = -1; break; // up
      case 2: dx = -1; break; // left
      case 3: dy =  1; break; // down
    }
    if ( dx == 0 && dy == 0 ) return;
    if ( map[boyY+dy][boyX+dx] == 'B' ) return; // block
    boyX += dx; boyY += dy;
    if ( map[boyY][boyX] == ' ' && map[boyY+1][boyX] == ' ' ) { // drop
      falling = true;
      boyMove(3);
    }
  }

  // 表示の位置が判定の位置に追いついていなければtrue
  public boolean isBoyMoving() {
    return drawX != 40*boyX+31 || drawY != 40*boyY+20;
  }

  // 表示の位置を、判定の位置へ向けてdt秒ぶんだけ動かす
  public void updateBoyPosition(double dt) {
    double targetX = 40*boyX+31;
    double targetY = 40*boyY+20;

    if ( drawX != targetX ) {         // 横方向の移動を先に行う
      drawX = approach(drawX, targetX, WALK_SPEED * dt);
    } else if ( drawY != targetY ) {  // 横方向が終わったら縦方向へ動かす
      if ( falling ) {
        fallSpeed += GRAVITY * dt;    // 落下中は少しずつ速くなる
        drawY = approach(drawY, targetY, fallSpeed * dt);
      } else {
        drawY = approach(drawY, targetY, WALK_SPEED * dt);
      }
    }

    if ( !isBoyMoving() ) {           // 到着したときの処理
      falling = false;
      fallSpeed = 0;
      if ( map[boyY][boyX] == 'T' ) getItem(); // get Item
    }
  }

  // currentをtargetへ向けて最大stepだけ近づける
  private double approach(double current, double target, double step) {
    if ( Math.abs(target - current) <= step ) return target;
    return current + Math.signum(target - current) * step;
  }
  
  public void drawGirl() {
    girlView.setX(40*girlX+31);
    girlView.setY(40*girlY+20);
    girlView.toFront();
  }

  public void girlMove() {
    if (!hasTrophy) {
      girlView.setImage(girlImage01);
      return;
    }; //　アイテムがGetされていなければ静止画

    girlMotion = (girlMotion+1)%120; // girlMotion（120フレーム分）の中の画像を設定
    switch (girlMotion) {
    case 0:
      girlView.setImage(girlImage01); break;
    case 18:
      girlView.setImage(girlImage02); break;
    case 60:
      girlView.setImage(girlImage01); break;
    case 66:
      girlView.setImage(girlImage02); break;
    case 72:
      girlView.setImage(girlImage01); break;
    case 78:
      girlView.setImage(girlImage02); break;
    case 84:
      girlView.setImage(girlImage01); break;
    case 102:
      girlView.setImage(girlImage02); break;
    }
  }

  public void rotateTrophy() {
    trophy.rotate();
  }
  
  public void drawTrophy() {
    // トロフィの描画
    if (hasTrophy) {
      trophy.clear();
    } else {
      trophy.draw();
    }
  }

  public void displayTime(int t) {
    if ( hasTrophy ) { // トロフィーを取ったらクリア（時間切れにならない）
      timeText.setFill(Color.YELLOW);
      timeText.setText("Clear!");
    } else if ( gameover ) {
      timeText.setFill(Color.RED);
      timeText.setText("Game Over");
    } else {
      timeText.setFill(Color.ORANGE);
      timeText.setText("Time: " + t);
      if ( t == 0 ) gameover = true;
    }
  }
  
  public void getItem() {
    hasTrophy = true;
  }
}


abstract class Tile {
  protected Group parts;

  Tile(int x, int y) {
    parts = new Group();
    parts.setTranslateX(x);
    parts.setTranslateY(y);
    construct();
  }
  
  //public void setX(double x) {parts.setTranslateX(x)};
  //public void setY(double y) {parts.setTranslateY(y)};
  //public double getX() {return parts.getTranslateX()};
  //public double getY() {return parts.getTranslateY()};
  public Group getParts() {return parts;};

  abstract public void construct(); // 抽象メソッド
  
}


class Ladder extends Tile {
  
  Ladder(int x, int y) {
    super(x, y);
  }
  
  @Override
  public void construct() { // 抽象メソッドの実装（継承したクラスで実装しなければならない）
    Color c = Color.CYAN;
    
    Rectangle r1 = new Rectangle(4, 0, 4, 40);
    r1.setFill(c);
    Rectangle r2 = new Rectangle(32, 0, 4, 40);
    r2.setFill(c);
    Rectangle r3 = new Rectangle(8, 8, 24, 4);
    r3.setFill(c);
    Rectangle r4 = new Rectangle(8, 28, 24, 4);
    r4.setFill(c);
    parts.getChildren().add(r1);
    parts.getChildren().add(r2);
    parts.getChildren().add(r3);
    parts.getChildren().add(r4);
  }
}


class Block extends Tile {

  Block(int x, int y) {
    super(x, y);
  }
  
  @Override
  public void construct() { // 抽象メソッドの実装（継承したクラスで実装しなければならない）
    Color c = Color.GREEN;
    
    Rectangle r1 = new Rectangle(0, 0, 26, 10);
    r1.setFill(c);
    Rectangle r2 = new Rectangle(32, 0, 8, 10);
    r2.setFill(c);
    Rectangle r3 = new Rectangle(0, 15, 10, 10);
    r3.setFill(c);
    Rectangle r4 = new Rectangle(16, 15, 24, 10);
    r4.setFill(c);
    Rectangle r5 = new Rectangle(0, 30, 18, 10);
    r5.setFill(c);
    Rectangle r6 = new Rectangle(24, 30, 16, 10);
    r6.setFill(c);
    parts.getChildren().add(r1);
    parts.getChildren().add(r2);
    parts.getChildren().add(r3);
    parts.getChildren().add(r4);
    parts.getChildren().add(r5);
    parts.getChildren().add(r6);
  }
}


class Trophy {

  private int[] xx =
    {5, 20, 30, 35, 30, 15, 30, 10, 15, 20};
  private int[] yy = 
    {-60, -55, -40, -30, -20, -10, -25, 25, 35, 50};


  private double[][] x = new double[10][10];
  private double[][] y = new double[10][10];
  private double[][] z = new double[10][10];
  private double alpha = Math.PI/90;
  private double beta  = Math.PI/90;
  private double gamma = Math.PI/90;
  private double delta = Math.PI/5;
  
  protected int n;
  private int offset_x, offset_y;

  private Canvas canvas;
  private GraphicsContext gc;

  // コンストラクタ
  Trophy(int initX, int initY) {
    this.n = 1;
    for (int i=0; i<10; i++) {
      x[0][i] = xx[i];
      y[0][i] = yy[i];
      z[0][i] = 0;
    }
    double x1, z1;
    for (int i=0; i<9; i++) {
      for (int j=0; j<10; j++) {
	x1 = x[i][j]; z1 = z[i][j];
	x[i+1][j] = x1*Math.cos(delta)+
	            z1*Math.sin(delta);
	y[i+1][j] = y[i][j];
	z[i+1][j] = -x1*Math.sin(delta)+
	            z1*Math.cos(delta);
      }
    }
    canvas = new Canvas(40, 40);
    gc = canvas.getGraphicsContext2D();
    canvas.setTranslateX(initX * 40 + 20);
    canvas.setTranslateY(initY * 40 + 20);
  }

  public void draw() {
    gc.clearRect(0,0, canvas.getWidth(), canvas.getHeight());
    gc.setStroke(Color.YELLOW);
    int x1, y1, x2, y2;
    int offsetX = 20;
    int offsetY = 20;

    for (int i=0; i<10; i++) {
      for (int j=0; j<10; j++) {
	x1 = (int)(x[i][j]/3) + offsetX;
	y1 = (int)(y[i][j]/3) + offsetY;
	x2 = (int)(x[(i+1)%10][j]/3) + offsetX;
	y2 = (int)(y[(i+1)%10][j]/3) + offsetY;
	gc.strokeLine(x1,y1,x2,y2);
      }
    }
    for (int i=0; i<10; i++) {
      for (int j=0; j<9; j++) {
	x1 = (int)(x[i][j]/3) + offsetX;
	y1 = (int)(y[i][j]/3) + offsetY;
	x2 = (int)(x[i][(j+1)%10]/3) + offsetX;
	y2 = (int)(y[i][(j+1)%10]/3) + offsetY;
	gc.strokeLine(x1,y1,x2,y2);
      }
    }
  }

  public void clear() {
    gc.clearRect(0,0, canvas.getWidth(), canvas.getHeight());
  }
  public void rotate() {
    double x1,x2,x3,y1,y2,y3,z1,z2;
    for (int i=0; i<10; i++)
      for (int j=0; j<10; j++) {
	x1 = x[i][j]; y1 = y[i][j];
	z1 = z[i][j]; x2 = x1;
	y2 = y1*Math.cos(alpha)-z1*Math.sin(alpha);
	z2 = y1*Math.sin(alpha)+z1*Math.cos(alpha);
	x3 = x2*Math.cos(beta)+z2*Math.sin(beta);
	y3 = y2;
	x[i][j] = x3*Math.cos(gamma)-y3*Math.sin(gamma);
	y[i][j] = x3*Math.sin(gamma)+y3*Math.cos(gamma);
	z[i][j] = -x2*Math.sin(beta)+z2*Math.cos(beta);
      }
  }

  public Canvas getCanvas() {
    return canvas;
  }
}
