import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import ShimmerBlock from '@components/ShimmerBlock/ShimmerBlock';
import TransactionsSkeleton from './TransactionsSkeleton';

jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

describe('TransactionsSkeleton', () => {
  it('stands in for days as a header bar above a card of their rows', () => {
    render(<TransactionsSkeleton />);

    const blocks = screen.UNSAFE_getAllByType(ShimmerBlock).map(({ props }) => StyleSheet.flatten(props.style));

    expect(blocks).toEqual([
      expect.objectContaining({ width: '40%', height: 14 }),
      expect.objectContaining({ width: '100%', height: 2 * 62 + 1 + 10, borderRadius: 20 }),
      expect.objectContaining({ width: '40%', height: 14 }),
      expect.objectContaining({ width: '100%', height: 3 * 62 + 2 + 10, borderRadius: 20 }),
    ]);
  });
});
