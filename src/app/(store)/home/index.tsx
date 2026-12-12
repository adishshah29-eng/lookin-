// The homepage.
import { homeData } from "./data";
import { Classic } from "./classic";

export async function HomePage() {
  return <Classic d={await homeData()} />;
}
