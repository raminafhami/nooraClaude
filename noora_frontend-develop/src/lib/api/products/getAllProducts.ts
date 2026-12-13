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
  // Let ky encode searchParams once — pre-encoding filters in the URL path
  // can double-encode Persian product names and break warehouse lookups.
  const searchParams: Record<string, string | number> = { page, size };
  if (searchByName) {
    searchParams.filters = JSON.stringify({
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
    });
  }

  return apiClient.get({
    url: "products",
    searchParams,
  });
}
