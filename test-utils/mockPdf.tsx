import React, { forwardRef, useImperativeHandle } from 'react';
import { View } from 'react-native';

/** Stand-in for react-native-pdf: records what the screen asks for and lets tests act as the viewer. */
export const pdfCalls: {
  lastProps: Record<string, any> | null;
  totalPages: number;
  setPage: jest.Mock;
} = {
  lastProps: null,
  totalPages: 100,
  // The real viewer reports the new page through onPageChanged after setPage.
  setPage: jest.fn((page: number) => {
    pdfCalls.lastProps?.onPageChanged?.(page, pdfCalls.totalPages);
  }),
};

const MockPdf = forwardRef((props: Record<string, any>, ref) => {
  pdfCalls.lastProps = props;
  useImperativeHandle(ref, () => ({ setPage: pdfCalls.setPage }));
  return <View testID="pdf-view" />;
});
MockPdf.displayName = 'MockPdf';

export default MockPdf;
