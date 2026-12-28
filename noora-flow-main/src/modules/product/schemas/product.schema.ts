import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, HydratedDocument, Schema as SchemaTypes } from 'mongoose';
import { ProductCategory } from 'src/modules/product-category/schemas/product-category.schema';
export interface IStock {
  quantity: number;
  startIndex: number;
  endIndex: number;
  counter?: number;
  /** false = quantity-only lot (no serial/counter). Missing/true = serialized. */
  hasCounter?: boolean;
  unit?: string;
  initialQuantity?: number;
}

@Schema({
  toJSON: {
    virtuals: true,
    transform(doc: any, ret: any) {
      delete ret._id;
      if (ret?.category) {
        delete ret.categoryId;
      }
      ret.stockQuantity = ret?.stock?.reduce((acc, cur) => {
        return acc + cur.quantity;
      }, 0);
      return ret;
    },
  },
  toObject: {
    virtuals: true,
    transform(doc: any, ret: any) {
      delete ret._id;
      if (ret?.category) {
        delete ret.categoryId;
      }
      ret.stockQuantity = ret?.stock?.reduce((acc, cur) => {
        return acc + cur.quantity;
      }, 0);
      return ret;
    },
  },
})
class Stock {
  @Prop({ type: Number, required: true })
  quantity: number;

  @Prop({ type: Number, required: true })
  startIndex: number;

  @Prop({ type: Number, required: true })
  endIndex: number;

  @Prop({
    type: Number,
    default: 1,
  })
  counter: number;

  @Prop({
    type: Boolean,
    required: false,
    default: true,
  })
  hasCounter?: boolean;

  @Prop({
    type: String,
    required: false,
  })
  unit?: string;

  @Prop({
    type: Number,
    required: false,
  })
  initialQuantity?: number;
}
@Schema({
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform(doc: any, ret: any) {
      delete ret._id;
      if (ret?.category) {
        delete ret.categoryId;
      }
      ret.stockQuantity = ret?.stock?.reduce((acc, cur) => {
        return acc + cur.quantity;
      }, 0);
      return ret;
    },
  },
  toObject: {
    virtuals: true,
    transform(doc: any, ret: any) {
      delete ret._id;
      if (ret?.category) {
        delete ret.categoryId;
      }
      ret.stockQuantity = ret?.stock?.reduce((acc, cur) => {
        return acc + cur.quantity;
      }, 0);
      return ret;
    },
  },
})
export class Product extends Document {
  @Prop({ type: Number, default: 0 })
  inventoryVersion: number;

  @Prop({ type: String })
  operationalKey?: string;

  @Prop({ type: Date })
  archivedAt?: Date;

  @Prop({
    type: String,
    required: true,
  })
  name: string;

  @Prop({
    type: SchemaTypes.Types.ObjectId,
    ref: ProductCategory.name,
    required: true,
  })
  categoryId: string;

  @Prop([Stock])
  stock: Stock[];

  @Prop({ type: Number, required: true })
  alertThreshold: number;
}
export type ProductDocument = Product & Document;

const ProductSchema = SchemaFactory.createForClass(Product);
ProductSchema.index(
  { operationalKey: 1 },
  { unique: true, partialFilterExpression: { operationalKey: { $type: 'string' } } },
);

ProductSchema.virtual('category', {
  ref: ProductCategory.name,
  localField: 'categoryId',
  foreignField: '_id',
  options: {
    projection: '_id name key',
  },
  justOne: true,
});

export { ProductSchema };
