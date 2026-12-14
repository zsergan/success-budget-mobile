import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import { StackActions } from '@react-navigation/native';

// Takes exactly this route off the stack, wherever it sits, with the `count - 1` routes right under it: routes pushed
// over it by something else stay, with their focus.
const removeRoute = (navigation: Pick<NavigationProp<ParamListBase>, 'dispatch'>, key: string, count = 1) =>
  navigation.dispatch((state) => ({ ...StackActions.pop(count), source: key, target: state.key }));

export default removeRoute;
