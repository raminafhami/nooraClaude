import apiClient from "../client";

interface GetAllProductsProps {
  page: number;
  size: number;
  searchByName?: string;
}

export default async function GetAllProducts({
  page,
  size,
  searchByName,
}: GetAllProductsProps) {
  let response;
  const filters = searchByName
    ? encodeURIComponent(
        JSON.stringify({
          $or: [
            {
              $expr: {
                $regexMatch: {
                  input: { $concat: ["$name", " "] },
                  regex: searchByName,
                  options: "i",
                },
              },
            },
          ],
        }),
      )
    : "";
  let link = `products?page=${page}&size=${size}${
    filters ? `&filters=${filters}` : ""
  }`;

  response = await apiClient.get({
    url: link,
  });

  return response;
}
