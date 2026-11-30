export type ToolType =
  | 'select'
  | 'hand'
  | 'eraser'
  | 'pen'
  | 'marker'
  | 'line'
  | 'arrow'
  | 'curve'
  | 'shape'
  | 'text'
  | 'formula'
  | 'latex'
  | 'graph';

export type ShapeKind =
  | 'rect'
  | 'square'
  | 'ellipse'
  | 'triangle'
  | 'diamond'
  | 'polygon'
  | 'axes';

export type LineStyle = 'solid' | 'dashed' | 'dotted';

export type EraserMode = 'object' | 'area';

export type GridBackground =
  | 'grid'
  | 'small-grid'
  | 'lined'
  | 'dots'
  | 'blank'
  | 'chalkboard';

export type InputMode = 'mouse' | 'stylus';

export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface PenPreset {
  id: string;
  name: string;
  tool: 'pen' | 'marker';
  color: string;
  width: number;
  lineStyle: LineStyle;
}

export interface BoardSettings {
  gridType: GridBackground;
  snapToGrid: boolean;
  gridSize: number;
  uiTheme: 'dark-bar' | 'slate-bar';
}

export interface BaseElement {
  id: string;
  type:
    | 'stroke'
    | 'line'
    | 'arrow'
    | 'curve'
    | 'shape'
    | 'text'
    | 'formula'
    | 'graph'
    | 'image'
    | 'video'
    | 'file';
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  zIndex: number;
  locked: boolean;
  opacity: number;
}

export interface StrokeElement extends BaseElement {
  type: 'stroke';
  tool: 'pen' | 'marker';
  points: Point[]; // relative to x, y or absolute world coords — we store world coords and keep x,y,width,height synced as bounds
  strokeColor: string;
  strokeWidth: number;
  lineStyle: LineStyle;
}

export interface LineElement extends BaseElement {
  type: 'line' | 'arrow';
  start: Point;
  end: Point;
  strokeColor: string;
  strokeWidth: number;
  lineStyle: LineStyle;
}

export interface CurveElement extends BaseElement {
  type: 'curve';
  points: Point[];
  smooth: boolean;
  strokeColor: string;
  strokeWidth: number;
  lineStyle: LineStyle;
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shapeKind: ShapeKind;
  strokeColor: string;
  strokeWidth: number;
  lineStyle: LineStyle;
  fillColor: string;
  fillOpacity: number;
  sides?: number; // for polygon
}

export type TextFontFamily = 'sans' | 'serif' | 'mono' | 'hand';

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: TextFontFamily;
  color: string;
  bold: boolean;
  italic: boolean;
  backgroundColor: string; // 'transparent' or hex
}

export interface FormulaElement extends BaseElement {
  type: 'formula';
  latex: string;
  sourceTool: 'formula' | 'latex';
  fontSize: number;
  color: string;
  backgroundColor: string; // 'transparent' or hex
}

export interface GraphFunction {
  id: string;
  expression: string;
  color: string;
  visible: boolean;
}

export interface GraphElement extends BaseElement {
  type: 'graph';
  functions: GraphFunction[];
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  showGrid: boolean;
  title?: string;
}

export interface ImageElement extends BaseElement {
  type: 'image';
  src: string; // data URL
  name: string;
  isPdfPage?: boolean;
  pageNumber?: number;
}

export interface VideoElement extends BaseElement {
  type: 'video';
  sourceType: 'embed' | 'local';
  provider?: 'youtube' | 'rutube' | 'vk';
  url: string; // embed URL or data URL
  originalUrl?: string;
  title: string;
}

export interface FileElement extends BaseElement {
  type: 'file';
  fileName: string;
  fileSize: number;
  mimeType: string;
  dataUrl: string;
}

export type BoardElement =
  | StrokeElement
  | LineElement
  | CurveElement
  | ShapeElement
  | TextElement
  | FormulaElement
  | GraphElement
  | ImageElement
  | VideoElement
  | FileElement;

export interface LessonMessage {
  id: string;
  author: 'Преподаватель' | 'Ученик' | 'Заметка';
  text: string;
  createdAt: number;
}

export interface GeometryToolState {
  visible: boolean;
  x: number;
  y: number;
  rotation: number; // degrees
  length?: number; // ruler length in px
}

export interface BoardDocument {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  elements: BoardElement[];
  messages: LessonMessage[];
  notes: string;
  settings: BoardSettings;
  camera: Camera;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}
