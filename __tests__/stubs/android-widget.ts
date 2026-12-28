/**
 * react-native-android-widget for Jest: the real widget components and tree
 * builder (plain JS), without the package index, which looks up the native
 * module. Lets __tests__/widgets.render.test.ts build the exact tree Android
 * would draw.
 */
const lib = 'react-native-android-widget/lib/commonjs';

export const { FlexWidget } = require(`${lib}/widgets/FlexWidget`);
export const { TextWidget } = require(`${lib}/widgets/TextWidget`);
export const { OverlapWidget } = require(`${lib}/widgets/OverlapWidget`);
export const { SvgWidget } = require(`${lib}/widgets/SvgWidget`);
export const { buildWidgetTree } = require(`${lib}/api/build-widget-tree`);
