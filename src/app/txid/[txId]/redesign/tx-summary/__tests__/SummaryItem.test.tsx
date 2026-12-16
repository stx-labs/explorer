import { system } from '@/ui/theme/theme';
import { ChakraProvider } from '@chakra-ui/react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';

import { PriceSummaryItemValue } from '../SummaryItem';

function renderPrice(stxPrice: number) {
  return render(
    <ChakraProvider value={system}>
      <PriceSummaryItemValue value="2500000" stxPrice={stxPrice} />
    </ChakraProvider>
  );
}

test('shows the usd value next to the stx amount', () => {
  renderPrice(2);

  expect(screen.getByText('$5.00')).toBeInTheDocument();
});

test('hides the usd value when the price is missing', () => {
  const { container } = renderPrice(0);

  expect(container).toHaveTextContent('2.50 STX');
  expect(container).not.toHaveTextContent('$');
  expect(screen.queryByLabelText('copy usd price')).not.toBeInTheDocument();
});
