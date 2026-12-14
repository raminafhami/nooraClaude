import { useEffect, useState } from "react";
import { toast } from "sonner";

import GetAllProductById from "@/api/products/getAllProductById";
import GetAllProductsCategory from "@/api/products/getAllProductsCategory";
import PostNewProducts from "@/api/products/postNewProducts";
import PutNewProducts from "@/api/products/putNewProducts";
import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { useTableStore } from "@/cache/store/tableStore";
import { Button } from "@/components/ui/button";
import { Loading } from "@/ui/Loader";
import MyModal from "@/ui/Modal/contextlessModal/Modal";

interface AddNewProductProps {
	isShow: boolean;
	setShow: (isShow?: any) => void;
	getData: () => void;
	isEdit?: any;
}

type CounterChoice = "with" | "without" | undefined;

interface FormAttribuiteProps {
	name?: string;
	categoryId?: string;
	operationalKey?: string;
	endIndex?: number;
	startIndex?: number;
	alertThreshold?: number;
	counterChoice?: CounterChoice;
	quantity?: number;
	unit?: string;
}

const fieldClass =
	"group relative mx-[1rem] mb-[1rem] mt-[1rem] w-[300px] text-ellipsis rounded rounded-2xl border-2 border-white bg-white px-2 py-2 pl-[2.8rem] pr-[.5rem] text-[.9rem] placeholder-gray-400 focus:border-blue-500 focus:text-black focus:outline-0";
const selectClass =
	"group relative mx-[1rem] mb-[1rem] w-[300px] text-ellipsis rounded rounded-2xl border-2 border-white bg-white px-2 py-2 pl-[2.8rem] pr-[2rem] text-[.9rem] placeholder-gray-400 focus:border-blue-500 focus:text-black focus:outline-0";

function isOperational(category?: { key?: string; name?: string }) {
	return category?.key === "operational-inspection" || category?.name === "بازرسی عملیاتی";
}

export default function AddNewProduct({
	isShow,
	setShow,
	getData,
	isEdit,
}: AddNewProductProps) {
	const { setTableData } = useTableStore();
	const { identity } = useLoggedInUser();
	const canManageOperational = identity.groups.some((role) => role === "super-admin" || role === "ceo");

	const [loading, setLoading] = useState<boolean>(false);
	const [category, setCategories] = useState<any>();
	const [product, setProduct] = useState<any>();
	const [formAttribuite, setFormAttribuite] = useState<FormAttribuiteProps>();
	const selectedCategory = category?.find((item: { id: string }) => item.id === formAttribuite?.categoryId);
	const operational = isOperational(selectedCategory ?? product?.category);

	const useCounter = formAttribuite?.counterChoice === "with";
	const withoutCounter = formAttribuite?.counterChoice === "without";

	async function sendProducts() {
		setLoading(true);
		try {
			if (!formAttribuite?.name) {
				return handleInvalidForm("نام را وارد کنید!");
			}
			if (!formAttribuite?.categoryId || formAttribuite.categoryId === "undefined") {
				return handleInvalidForm("دسته بندی را وارد کنید!");
			}
			const operationalKey = operational ? formAttribuite.operationalKey?.trim() : undefined;
			if ((operational || isOperational(product?.category)) && !canManageOperational) {
				return handleInvalidForm("مدیریت اقلام عملیاتی فقط برای مدیر ارشد سیستم و مدیرعامل مجاز است.");
			}
			if (operational && !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(operationalKey ?? "")) {
				return handleInvalidForm("کلید انگلیسی یکتا را وارد کنید، مانند sampling-form.");
			}

			if (isEdit) {
				const res = await PutNewProducts({
					name: formAttribuite?.name,
					categoryId: formAttribuite?.categoryId,
					operationalKey,
					id: isEdit,
					alertThreshold: formAttribuite?.alertThreshold,
				});
				if (res) {
					toast.success("با موفقیت ویرایش شد!");
					setTimeout(() => {
						setTableData({
							tableName: "StorageTable",
							page: 0,
							size: 20,
						});
						getData();
						setLoading(false);
						setShow(false);
					}, 300);
				}
			} else {
				if (!formAttribuite?.counterChoice) {
					return handleInvalidForm(
						"با شمارنده یا بدون شمارنده را انتخاب کنید!",
					);
				}
				if (useCounter) {
					if (
						formAttribuite?.startIndex == null ||
						formAttribuite.startIndex < 0
					) {
						return handleInvalidForm("شماره شروع را وارد کنید!");
					}
					if (
						formAttribuite?.endIndex == null ||
						formAttribuite.endIndex < formAttribuite.startIndex
					) {
						return handleInvalidForm("شماره پایان را درست وارد کنید!");
					}
				} else {
					if (!formAttribuite?.quantity || formAttribuite.quantity <= 0) {
						return handleInvalidForm("تعداد را وارد کنید!");
					}
					if (!formAttribuite?.unit?.trim()) {
						return handleInvalidForm("واحد را وارد کنید!");
					}
				}

				const res = await PostNewProducts(
					useCounter
						? {
								name: formAttribuite.name,
								categoryId: formAttribuite.categoryId,
								operationalKey,
								alertThreshold: formAttribuite.alertThreshold,
								useCounter: true,
								startIndex: formAttribuite.startIndex,
								endIndex: formAttribuite.endIndex,
							}
						: {
								name: formAttribuite.name,
								categoryId: formAttribuite.categoryId,
								operationalKey,
								alertThreshold: formAttribuite.alertThreshold,
								useCounter: false,
								quantity: formAttribuite.quantity,
								unit: formAttribuite.unit,
							},
				);
				if (res) {
					toast.success("با موفقیت ثبت شد!");
					setTimeout(() => {
						setTableData({
							tableName: "StorageTable",
							page: 0,
							size: 20,
						});
						getData();
						setLoading(false);
						setShow(false);
					}, 300);
				}
			}
		} catch (e) {
			setLoading(false);
		}
		setLoading(false);
	}

	function handleInvalidForm(message: string) {
		toast.warning(message);
		setLoading(false);
	}

	async function getProduct() {
		setLoading(true);
		try {
			if (isEdit) {
				let res = GetAllProductById({ id: isEdit });
				res.then((res) => {
					if (res) {
						setProduct(res.result);
						setLoading(false);
					}
				});
			}
		} catch (e) {
			toast.error("خطایی در دریافت دسته بندی ها رخ داد!");
			setLoading(true);
		}
		setLoading(true);
	}

	async function getCategory() {
		try {
			let res = GetAllProductsCategory({ page: 0, size: 999 });
			res.then((res) => {
				if (res) {
					setCategories(res.result.data);
				}
			});
		} catch (e) {
			toast.error("خطایی در دریافت دسته بندی ها رخ داد!");
		}
	}

	useEffect(() => {
		getCategory();
		if (isEdit) {
			getProduct();
		}
	}, []);

	useEffect(() => {
		if (product) {
			setFormAttribuite((prev) => ({
				...prev,
				name: product.name,
				categoryId: product.category?.id,
				operationalKey: product.operationalKey,
				startIndex: product.startIndex,
				endIndex: product.endIndex,
				alertThreshold: product.alertThreshold || undefined,
			}));
		}
	}, [product]);

	return (
		<>
			{
				<MyModal
					size={"2xl"}
					title={`${isEdit ? "ویرایش" : "افزودن محصول"}`}
					content={
						<>
							{loading ? (
								<Loading />
							) : (
								<div className={`"justify-center" mt-6 flex w-full`}>
									<div
										className={`col-span-9 col-start-1 mb-[1rem] flex w-full flex-col rounded-xl border-x-4 border-gray-200 bg-gray-100 p-1`}
									>
										<div className="relative flex flex-col">
											<label className="mx-[1.5rem] my-[.5rem] select-none">
												دسته بندی
											</label>

											<select
												onChange={(event) =>
													setFormAttribuite((prev) => ({
														...prev,
														categoryId: event.target.value,
													}))
												}
												onKeyDown={() => null}
												className={selectClass}
												defaultValue={
													formAttribuite?.categoryId
														? formAttribuite?.categoryId
														: "undefined"
												}
											>
												<option
													value={"undefined"}
													disabled
													selected={formAttribuite?.categoryId ? false : true}
												>
													انتخاب
												</option>
												{category?.map((cat: any) => (
													<option
														key={cat.id}
														value={cat.id}
														disabled={isOperational(cat) && !canManageOperational}
														selected={
															formAttribuite?.categoryId &&
															formAttribuite?.categoryId === cat.id
																? true
																: false
														}
													>
														{cat.name}
													</option>
												))}
											</select>
										</div>
										<label className="mx-[1.5rem] mt-[.5rem] select-none">
											نام
										</label>
										<input
											onChange={(event) =>
												setFormAttribuite((prev) => ({
													...prev,
													name: event.target.value,
												}))
											}
											value={formAttribuite?.name}
											className={fieldClass}
											placeholder={"نام"}
										/>
										{operational && (
											<label className="mx-4">
												کلید ثابت انگلیسی
												<input
													className={fieldClass}
													dir="ltr"
													placeholder="sampling-form"
													readOnly={Boolean(product?.operationalKey) || !canManageOperational}
													value={formAttribuite?.operationalKey ?? ""}
													onChange={(event) => setFormAttribuite((prev) => ({
														...prev,
														operationalKey: event.target.value,
													}))}
												/>
											</label>
										)}

										{!isEdit && (
											<>
												<label className="mx-[1.5rem] mt-[.5rem] select-none">
													با شمارنده یا بدون شمارنده؟
												</label>
												<select
													onChange={(event) =>
														setFormAttribuite((prev) => ({
															...prev,
															counterChoice: event.target
																.value as CounterChoice,
														}))
													}
													value={formAttribuite?.counterChoice || ""}
													className={selectClass}
												>
													<option value="" disabled>
														انتخاب کنید
													</option>
													<option value="with">با شمارنده</option>
													<option value="without">بدون شمارنده</option>
												</select>

												{useCounter && (
													<>
														<label className="mx-[1.5rem] mt-[.5rem] select-none">
															شروع از
														</label>
														<input
															onChange={(event) =>
																setFormAttribuite((prev) => ({
																	...prev,
																	startIndex: +event.target.value?.replace(
																		/[^\d.-]+/g,
																		"",
																	),
																}))
															}
															value={formAttribuite?.startIndex}
															className={fieldClass}
															placeholder={"شمارنده"}
														/>
														<label className="mx-[1.5rem] mt-[.5rem] select-none">
															تا
														</label>
														<input
															onChange={(event) =>
																setFormAttribuite((prev) => ({
																	...prev,
																	endIndex: +event.target.value?.replace(
																		/[^\d.-]+/g,
																		"",
																	),
																}))
															}
															value={formAttribuite?.endIndex}
															className={fieldClass}
															placeholder={"شمارنده"}
														/>
													</>
												)}

												{withoutCounter && (
													<>
														<label className="mx-[1.5rem] mt-[.5rem] select-none">
															تعداد
														</label>
														<input
															onChange={(event) =>
																setFormAttribuite((prev) => ({
																	...prev,
																	quantity: +event.target.value?.replace(
																		/[^\d.-]+/g,
																		"",
																	),
																}))
															}
															value={formAttribuite?.quantity || ""}
															className={fieldClass}
															placeholder={"تعداد"}
														/>
														<label className="mx-[1.5rem] mt-[.5rem] select-none">
															واحد
														</label>
														<input
															onChange={(event) =>
																setFormAttribuite((prev) => ({
																	...prev,
																	unit: event.target.value,
																}))
															}
															value={formAttribuite?.unit || ""}
															className={fieldClass}
															placeholder={"مثلاً عدد، کیلو، متر"}
														/>
													</>
												)}
											</>
										)}
										<label className="mx-[1.5rem] mt-[.5rem] select-none">
											میزان هشدار
										</label>
										<input
											onChange={(event) => {
												setFormAttribuite((prev) => ({
													...prev,
													alertThreshold: +event.target.value,
												}));
											}}
											value={formAttribuite?.alertThreshold}
											className={`group relative mx-4 my-4 w-[300px] text-ellipsis rounded rounded-2xl border-2 border-white bg-white px-2 py-2 pl-[2.8rem] pr-[.5rem] text-[.9rem] placeholder-gray-400 focus:border-blue-500 focus:text-black focus:outline-0`}
										/>
										<Button className="m-4" onClick={() => sendProducts()}>
											{loading ? (
												<Loading className="flex justify-center" size={"sm"} />
											) : (
												"ثبت"
											)}
										</Button>
									</div>
								</div>
							)}
						</>
					}
					name="addProducts"
					onClose={() => setShow(false)}
					show={isShow}
				/>
			}
		</>
	);
}
