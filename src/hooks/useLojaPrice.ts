import { useEffect, useState } from 'react';
import {
  formatarPrecoLoja,
  getCachedLojaPrice,
  refreshLojaPrice,
  subscribeLojaPrice,
} from '../services/lojaPrice.ts';

export interface LojaPrice {
  /** valor numérico, ex.: 50 */
  valor: number;
  /** "R$ 50,00" */
  brl: string;
  /** "R$ 50,00/mês" */
  brlMes: string;
  /** "R$ 50/mês" */
  brlCurtoMes: string;
}

/** Preço da propaganda das lojas, sincronizado com o Super Admin. */
export function useLojaPrice(): LojaPrice {
  const [valor, setValor] = useState(getCachedLojaPrice());

  useEffect(() => {
    const unsubscribe = subscribeLojaPrice(setValor);
    void refreshLojaPrice();
    return unsubscribe;
  }, []);

  return {
    valor,
    brl: formatarPrecoLoja(valor),
    brlMes: `${formatarPrecoLoja(valor)}/mês`,
    brlCurtoMes: `R$ ${valor}/mês`,
  };
}
