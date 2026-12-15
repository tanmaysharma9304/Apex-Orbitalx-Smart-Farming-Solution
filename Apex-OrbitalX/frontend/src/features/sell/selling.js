// Things to settle before and after a sale. No prices and no price advice.
export function sellingChecklist(crop) {
  const cane = crop === "Sugarcane";
  return [
    cane
      ? { id: "agree", text: "Agree the price, cutting date and payment date with the mill." }
      : { id: "compare", text: "Ask more than one buyer or market for today's price." },
    { id: "charges", text: "Ask what will be cut from the price, such as transport, loading or commission." },
    { id: "papers", text: "Ask which papers you need to bring." },
    { id: "weigh", text: "Watch the weighing, and check the weight on the slip." },
    { id: "receipt", text: "Ask for a receipt with the weight, price and date." },
    !cane && { id: "pay", text: "Agree when and how you will be paid." },
  ].filter(Boolean);
}
